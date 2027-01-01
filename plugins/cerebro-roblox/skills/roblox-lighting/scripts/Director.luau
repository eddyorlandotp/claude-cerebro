--!strict
-- Director: the ONE script on a client that writes Lighting, Atmosphere and the post effects.
-- Two scripts writing the same light is the usual cause of light that jumps or snaps back.
--
-- Layers, bottom to top:  the light saved in the place  >  base look or day track  >  weather  >  zone  >  moments
--
--   local Director = require(Kit.Director)
--   Director.start({ base = Looks.all.neonNight, lampLevel = Lamps.setLevel })
--   Director.start({ track = { { at = 5, look = ... }, { at = 17.7, look = ... } }, clock = WorldClock.now })
--
-- Zones: an invisible, uncollidable, unqueryable Part tagged "LightZone" with attributes
--   Look (name in Looks.all), Priority (number, default 0), Blend (seconds, default 1.2),
--   Lightning (0-1, default 1: how much of a strike is seen in there; 0 for a sealed room).
-- Under StreamingEnabled a zone only works while it is streamed in: keep zones in a Persistent model.

local CollectionService = game:GetService("CollectionService")
local GuiService = game:GetService("GuiService")
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")

local Looks = require(script.Parent.Looks)
local LookIO = require(script.Parent.LookIO)

export type Options = {
	base: Looks.Look?,
	track: { Looks.Mark }?,
	clock: (() -> number?)?,
	lampLevel: ((number) -> ())?,
	followCamera: boolean?, -- zones follow the character unless this is true
}
type Moment = { began: number, seconds: number, add: Looks.Look, shape: (number) -> number }

local Director = {}

local TAG = "LightZone"
local CHECK = 0.1 -- seconds between looks at where the player stands
local SLOW = 0.5 -- seconds between writes of the slow properties
local MARGIN = 2 -- studs a player must leave a zone by, so its edge does not chatter

-- Roblox updates these late or in visible steps, so they are written seldom instead of every frame.
local SLOW_KEYS: { [string]: boolean } = {
	["Atmosphere.Color"] = true,
	["Atmosphere.Decay"] = true,
	["Atmosphere.Haze"] = true,
	["Atmosphere.Glare"] = true,
	["Lighting.ClockTime"] = true,
	["Lighting.GeographicLatitude"] = true,
}

local options: Options = {}
local place: Looks.Look? = nil -- the place as it was
local saved: Looks.Look = {} -- the same with every missing section filled in, under everything
local base: Looks.Look = {}
local track: { Looks.Mark }? = nil
local weather: Looks.Look? = nil
local needed: { [string]: boolean } = {} -- sections some look has really asked for; the rest are never created
local lastStrike = -math.huge
local shown: Looks.Look = {} -- what the player sees, before moments
local from: Looks.Look = {}
local blend, blendTime = 1, 1
local zone: BasePart? = nil
local moments: { Moment } = {}
local written: { [string]: any } = {}
local lastSlow, lastCheck = -math.huge, -math.huge
local held = false
local connections: { RBXScriptConnection } = {}

local function same(a: any, b: any): boolean
	if type(a) == "number" and type(b) == "number" then
		return math.abs(a - b) < 5e-4
	elseif typeof(a) == "Color3" and typeof(b) == "Color3" then
		return math.abs(a.R - b.R) + math.abs(a.G - b.G) + math.abs(a.B - b.B) < 0.004
	end
	return a == b
end

local function write(look: Looks.Look, now: number)
	local slowToo = now - lastSlow >= SLOW
	if slowToo then
		lastSlow = now
	end
	for section, values in look do
		if not needed[section] then
			continue
		elseif section == "Lamps" then
			local level = values.Level
			local lampLevel = options.lampLevel
			if lampLevel and level ~= nil and not same(written.lamps, level) then
				written.lamps = level
				lampLevel(level)
			end
			continue
		end
		local target = LookIO.target(section, true)
		if not target then
			continue
		end
		for key, value in values do
			local path = `{section}.{key}`
			if same(written[path], value) or (SLOW_KEYS[path] and not slowToo and written[path] ~= nil) then
				continue
			end
			written[path] = value;
			(target :: any)[key] = value
		end
	end
end

local function inside(part: BasePart, position: Vector3, margin: number): boolean
	local p = part.CFrame:PointToObjectSpace(position)
	local half = part.Size / 2
	return math.abs(p.X) <= half.X + margin and math.abs(p.Y) <= half.Y + margin and math.abs(p.Z) <= half.Z + margin
end

-- Highest Priority wins, then the smaller room. The zone you are in gets the margin.
local function findZone(position: Vector3): BasePart?
	local best: BasePart?, bestPriority, bestVolume = nil, -math.huge, math.huge
	for _, item in CollectionService:GetTagged(TAG) do
		if item:IsA("BasePart") and item:IsDescendantOf(workspace) and inside(item, position, if item == zone then MARGIN else 0) then
			local priority = (item:GetAttribute("Priority") :: number?) or 0
			local volume = item.Size.X * item.Size.Y * item.Size.Z
			if priority > bestPriority or (priority == bestPriority and volume < bestVolume) then
				best, bestPriority, bestVolume = item, priority, volume
			end
		end
	end
	return best
end

local function standing(): Vector3
	local player = Players.LocalPlayer
	local character = player and player.Character
	local root = character and character.PrimaryPart
	if root and not options.followCamera then
		return root.Position
	end
	return workspace.CurrentCamera.CFrame.Position
end

local function need(look: Looks.Look)
	for section in look do
		needed[section] = true
	end
end

local function startBlend(seconds: number)
	from, blend, blendTime = shown, 0, math.max(seconds, 1e-3)
end

local function goal(): Looks.Look
	local look = base
	if track then
		local clock = if options.clock then options.clock() else nil
		if clock then
			look = Looks.at(track, clock)
			look = Looks.merge(look, { Lighting = { ClockTime = clock } })
		end
	end
	if weather then
		look = Looks.merge(look, weather)
	end
	if zone then
		local name = zone:GetAttribute("Look") :: string?
		local over = name and Looks.all[name]
		if over then
			need(over)
			return Looks.merge(look, over)
		end
	end
	return look
end

-- Numbers are added, colours are pulled towards, both by `amount`.
local function addMoment(look: Looks.Look, add: Looks.Look, amount: number): Looks.Look
	local over: Looks.Look = {}
	for section, values in add do
		local under = look[section] or {}
		local made: Looks.Section = {}
		for key, value in values do
			local was = under[key]
			if type(value) == "number" then
				made[key] = (if type(was) == "number" then was else 0) + value * amount
			elseif typeof(value) == "Color3" and typeof(was) == "Color3" then
				made[key] = was:Lerp(value, math.clamp(amount, 0, 1))
			end
		end
		over[section] = made
	end
	return Looks.merge(look, over)
end

local function step(dt: number)
	if held then
		return
	end
	local now = os.clock()
	local due = now - lastCheck >= CHECK
	if not due and blend >= 1 and #moments == 0 then
		return
	end
	if due then
		lastCheck = now
		local found = findZone(standing())
		if found ~= zone then
			local source = found or zone
			zone = found
			startBlend(((source :: BasePart):GetAttribute("Blend") :: number?) or 1.2)
		end
	end

	local target = goal()
	if blend < 1 then
		blend = math.min(1, blend + dt / blendTime)
		shown = Looks.mix(from, target, blend * blend * (3 - 2 * blend))
	else
		shown = target
	end

	local final = shown
	for i = #moments, 1, -1 do
		local moment = moments[i]
		local progress = (now - moment.began) / moment.seconds
		if progress >= 1 then
			table.remove(moments, i)
		else
			final = addMoment(final, moment.add, moment.shape(progress))
		end
	end
	write(final, now)
end

-- A short change on top of everything: numbers in `add` are added, colours pulled towards.
-- `shape` turns progress 0-1 into strength; it must end at 0.
function Director.moment(add: Looks.Look, seconds: number, shape: ((number) -> number)?)
	need(add)
	table.insert(moments, {
		began = os.clock(),
		seconds = seconds,
		add = add,
		shape = shape or function(p: number)
			return 1 - p
		end,
	})
end

-- Two beats and a fade: under three flashes a second. One soft swell for players who ask for less motion.
-- For everyone at once call WorldClock.strike() on the server and nothing here; this is for trying it out.
function Director.lightning(strength: number?)
	local power = strength or 1
	local calm = GuiService.ReducedMotionEnabled
	Director.moment({
		Lighting = { ExposureCompensation = 0.9 * power, OutdoorAmbient = Color3.fromRGB(170, 190, 225) },
	}, 0.9, function(p: number)
		if calm then
			return 0.3 * math.sin(p * math.pi)
		elseif p < 0.08 then
			return p / 0.08
		elseif p < 0.4 then
			return 0.15
		elseif p < 0.46 then
			return 0.15 + 0.65 * (p - 0.4) / 0.06
		end
		return 0.8 * (1 - (p - 0.46) / 0.54) ^ 2
	end)
end

-- Rain, smog, a power cut: laid over the hour of the day, under the zones. nil clears it.
function Director.weather(look: Looks.Look?, seconds: number?)
	weather = look
	if look then
		need(look)
	end
	startBlend(seconds or 4)
end

-- One fixed look from now on. This ENDS a day track; for a change on top of the day use Director.weather.
function Director.setBase(look: Looks.Look, seconds: number?)
	need(look)
	base = Looks.merge(saved, look)
	track = nil
	startBlend(seconds or 2)
end

-- Let go of the light (inspection light, cutscene, photo mode), then take it back.
function Director.hold(on: boolean)
	held = on
	if not on then
		table.clear(written) -- someone else may have written: put everything back
	end
end

function Director.start(given: Options)
	Director.stop()
	options = given
	local captured = LookIO.capture()
	need(captured)
	need(given.base or {})
	-- Every section filled in, so a look may name what the place lacks and still blend in and out again.
	saved = Looks.merge(LookIO.NEUTRAL, captured)
	place = captured
	base = Looks.merge(saved, given.base or {})
	if given.track then
		local made: { Looks.Mark } = {}
		for _, mark in given.track do
			need(mark.look)
			table.insert(made, { at = mark.at, look = Looks.merge(saved, mark.look) })
		end
		table.sort(made, function(a: Looks.Mark, b: Looks.Mark)
			return a.at < b.at
		end)
		track = made
	end
	shown, blend = goal(), 1
	table.insert(connections, RunService.PreRender:Connect(step))
	table.insert(
		connections,
		workspace:GetAttributeChangedSignal("StrikeAt"):Connect(function()
			local wait = ((workspace:GetAttribute("StrikeAt") :: number?) or 0) - workspace:GetServerTimeNow()
			if wait > -0.5 then -- an old strike replicated to a late joiner is not news
				task.delay(math.max(0, wait), function()
					local seen = if zone then (zone:GetAttribute("Lightning") :: number?) or 1 else 1
					if seen > 0 and os.clock() - lastStrike >= 1 then
						lastStrike = os.clock()
						Director.lightning(seen)
					end
				end)
			end
		end)
	)
end

-- Stops and puts the place's own light back.
function Director.stop()
	for _, connection in connections do
		connection:Disconnect()
	end
	table.clear(connections)
	table.clear(moments)
	if written.lamps ~= nil and options.lampLevel then
		options.lampLevel(1)
	end
	table.clear(written)
	table.clear(needed)
	zone, track, weather, held = nil, nil, nil, false
	lastSlow, lastCheck = -math.huge, -math.huge
	if place then
		LookIO.restore(place)
	end
	place, saved = nil, {}
end

return Director
