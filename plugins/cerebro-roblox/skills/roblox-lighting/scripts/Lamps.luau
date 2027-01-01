--!strict
-- Lamps: the ONE script on a client that writes lamp brightness. It keeps the nearest lamps as real lights,
-- fades them in and out, gives a few of them shadows, and runs flicker.
--
-- Tag a PointLight, SpotLight or SurfaceLight "KitLamp" (Rigs does it). Attributes on the light, read all the time:
--   Full     its true brightness. Set it in Studio: reading it live would learn a dimmed value.
--   Weight   how much a lamp matters, 1 by default: at 1.5 it wins against a sign at 1, and it burns from 1.5 times
--            as far away: Weight also multiplies reach.
--   Always   true: burns at full whatever the lamp level of the hour (a club seen from the street at noon).
--   Off      true keeps this lamp dark for everyone until it is cleared. Set it on the server.
--   Flicker  "hum", "faulty", "flame", "pulse" or "blink" (see Flicker). Leave out for a steady lamp.
-- Shadows ticked in Studio means "may cast shadows"; only the nearest few are given them.
-- An ObjectValue called "Glow" under the light may point at the glass it lights: a Neon part, SurfaceAppearance,
-- Decal, Beam or SurfaceGui, which then flickers in step.
--
-- If the project already has a script that dims lamps, move this idea into it. Never run two.

local CollectionService = game:GetService("CollectionService")
local GuiService = game:GetService("GuiService")
local RunService = game:GetService("RunService")

local Flicker = require(script.Parent.Flicker)
local LampBudget = require(script.Parent.LampBudget)

export type Options = {
	most: number?, -- real lights at once (48)
	shadows: number?, -- of those, how many may cast shadows (4)
	reach: number?, -- studs from the camera to a lamp of Weight 1 (220)
	fade: number?, -- seconds to fade in or out (0.5)
}

type AnyLight = PointLight | SpotLight | SurfaceLight
type Lamp = {
	light: AnyLight,
	full: number,
	kind: string?,
	seed: number,
	mayShadow: boolean,
	wanted: boolean,
	fade: number,
	last: number,
	glow: Instance?,
	glowFull: any,
	glowLast: number,
	always: boolean,
}

local Lamps = {}

local TAG = "KitLamp"
local CHECK = 0.25
local BLACK = Color3.new()

local lamps: { [Instance]: Lamp } = {}
local live: { [Instance]: Lamp } = {} -- the ones being written: wanted, or still fading out
local odd: { [Instance]: Lamp } = {} -- the ones that flicker: their glass does so near and far, lamp or no lamp
local level = 1
local connections: { RBXScriptConnection } = {}

local function where(light: Instance): Vector3?
	local parent = light.Parent
	if not parent then
		return nil
	elseif parent:IsA("Attachment") then
		return parent.WorldPosition
	elseif parent:IsA("BasePart") then
		return parent.Position
	end
	return nil
end

local GLOW_KEY: { [string]: string } = {
	SurfaceAppearance = "EmissiveStrength",
	Decal = "EmissiveStrength",
	Texture = "EmissiveStrength",
	Beam = "Brightness",
	SurfaceGui = "Brightness",
}

local function glowKey(thing: Instance): string?
	return if thing:IsA("BasePart") then "Color" else GLOW_KEY[thing.ClassName]
end

local function setGlow(lamp: Lamp, factor: number)
	local thing = lamp.glow
	if not thing or math.abs(factor - lamp.glowLast) < 0.01 then
		return
	end
	lamp.glowLast = factor
	local key = glowKey(thing)
	if key then
		(thing :: any)[key] = if key == "Color" then BLACK:Lerp(lamp.glowFull, factor) else lamp.glowFull * factor
	end
end

-- Looked for again until found: with streaming the glass may arrive after the light.
local function findGlow(lamp: Lamp)
	local pointer = lamp.light:FindFirstChild("Glow")
	if pointer and pointer:IsA("ObjectValue") and pointer.Value then
		local key = glowKey(pointer.Value)
		if key then
			-- The true value lives on the glass, so a dimmed one is never taken for it.
			if pointer.Value:GetAttribute("GlowFull") == nil then
				pointer.Value:SetAttribute("GlowFull", (pointer.Value :: any)[key])
			end
			lamp.glow = pointer.Value
			lamp.glowFull = pointer.Value:GetAttribute("GlowFull")
		end
	end
end

local function add(item: Instance)
	-- Only lamps standing in the world. A template in storage must stay as built, or its copies come out dark.
	-- (Clone templates in; one that is moved from storage into Workspace is not noticed.)
	if not item:IsA("Light") or lamps[item] or not item:IsDescendantOf(workspace) then
		return
	end
	local light = item :: AnyLight
	if not light.Enabled then
		return -- switched off by whoever built it: a dead lamp stays dead
	end
	local full = light:GetAttribute("Full") :: number?
	if not full then
		full = light.Brightness
		light:SetAttribute("Full", full)
	end
	local p = where(light) or Vector3.zero
	local lamp: Lamp = {
		light = light,
		full = full :: number,
		kind = light:GetAttribute("Flicker") :: string?,
		seed = Flicker.seed(p.X, p.Y, p.Z),
		mayShadow = light.Shadows,
		wanted = false,
		fade = 0,
		last = -1,
		glowLast = -1,
		always = false,
	}
	lamps[item] = lamp
	light.Shadows = false
	light.Enabled = false
end

local function handBack(lamp: Lamp)
	lamp.light.Brightness = lamp.full
	lamp.light.Shadows = lamp.mayShadow
	lamp.light.Enabled = true
	setGlow(lamp, 1)
end

local function remove(item: Instance)
	local lamp = lamps[item]
	if lamp then
		handBack(lamp)
	end
	lamps[item] = nil
	live[item] = nil
	odd[item] = nil
end

local function choose(most: number, shadows: number, reach: number)
	local eye = workspace.CurrentCamera.CFrame.Position
	local entries: { LampBudget.Entry } = {}
	for item, lamp in lamps do
		local p = where(item)
		if p and not item:GetAttribute("Off") then
			local weight = (item:GetAttribute("Weight") :: number?) or 1
			table.insert(entries, { id = item, distance = (p - eye).Magnitude / math.max(weight, 0.01), on = lamp.wanted })
		end
	end
	local chosen = LampBudget.choose(entries, most, reach, 0.85)

	local casting: { LampBudget.Entry } = {}
	for _, entry in entries do
		local lamp = lamps[entry.id]
		if chosen[entry.id] and lamp.mayShadow then
			-- Shadows pop when they switch, so a lamp holds on to them harder than to its light.
			table.insert(casting, { id = entry.id, distance = entry.distance, on = lamp.light.Shadows })
		end
	end
	local casts = LampBudget.choose(casting, shadows, reach, 0.6)

	for item, lamp in lamps do
		lamp.wanted = chosen[item] == true
		if lamp.wanted then
			live[item] = lamp
			lamp.full = (item:GetAttribute("Full") :: number?) or lamp.full
			lamp.always = item:GetAttribute("Always") == true
		end
		lamp.kind = item:GetAttribute("Flicker") :: string?
		if lamp.kind and not lamp.glow then
			findGlow(lamp)
		elseif not lamp.kind and odd[item] then
			setGlow(lamp, 1) -- mended
		end
		odd[item] = if lamp.kind then lamp else nil
		local cast = casts[item] == true
		if lamp.light.Shadows ~= cast then
			lamp.light.Shadows = cast
		end
	end
end

local function draw(dt: number, seconds: number)
	local now = workspace:GetServerTimeNow()
	local calm = GuiService.ReducedMotionEnabled
	for _, lamp in odd do
		setGlow(lamp, Flicker.factor(lamp.kind, lamp.seed, now, calm))
	end
	for item, lamp in live do
		lamp.fade = LampBudget.fade(lamp.fade, if lamp.wanted then 1 else 0, dt, seconds)
		if lamp.fade <= 0 then
			live[item] = nil
			lamp.last = -1
			lamp.light.Enabled = false
			continue
		end
		local factor = if lamp.kind then Flicker.factor(lamp.kind, lamp.seed, now, calm) else 1
		local value = lamp.full * (if lamp.always then 1 else level) * lamp.fade * factor
		local ends = value <= 0 and lamp.last > 0 -- a slow fade to nothing must still arrive
		if ends or math.abs(value - lamp.last) > 0.004 * math.max(lamp.full, 0.25) then
			lamp.last = value
			lamp.light.Brightness = value
			lamp.light.Enabled = value > 0
		end
	end
end

-- How strongly all lamps burn, 0-1. Director calls this from a look's Lamps.Level.
function Lamps.setLevel(value: number)
	level = value
end

function Lamps.count(): (number, number)
	local known, lit = 0, 0
	for _ in lamps do
		known += 1
	end
	for _ in live do
		lit += 1
	end
	return known, lit
end

function Lamps.start(given: Options?)
	Lamps.stop()
	local o: Options = given or {}
	local most, shadows, reach, seconds = o.most or 48, o.shadows or 4, o.reach or 220, o.fade or 0.5
	table.insert(connections, CollectionService:GetInstanceAddedSignal(TAG):Connect(add))
	table.insert(connections, CollectionService:GetInstanceRemovedSignal(TAG):Connect(remove))
	for _, item in CollectionService:GetTagged(TAG) do
		add(item)
	end
	-- ceiling: sorts every streamed-in lamp four times a second. Fine for a few thousand; past that, use a grid.
	local since = math.huge
	table.insert(
		connections,
		RunService.PreRender:Connect(function(dt: number)
			since += dt
			if since >= CHECK then
				since = 0
				choose(most, shadows, reach)
			end
			draw(dt, seconds)
		end)
	)
end

-- Stops and hands every lamp back as it was built.
function Lamps.stop()
	for _, connection in connections do
		connection:Disconnect()
	end
	table.clear(connections)
	for _, lamp in lamps do
		handBack(lamp)
	end
	table.clear(lamps)
	table.clear(live)
	table.clear(odd)
end

return Lamps
