--!strict
-- Rigs: light fittings for models that already exist. Studio only (command bar or an edit-mode tool).
-- Every call is one undo step. Everything made is tagged "LightKit", so Rigs.clear(model) removes the kit's
-- own work and nothing else. Lights are also tagged "KitLamp" with their brightness in the attribute Full.
--
-- The numbers are starting points. Place one, look at it, then place the rest.

local ChangeHistoryService = game:GetService("ChangeHistoryService")
local CollectionService = game:GetService("CollectionService")

local LightMath = require(script.Parent.LightMath)

local Rigs = {}

export type LampOptions = {
	color: Color3?,
	brightness: number?,
	range: number?,
	shadows: boolean?,
	flicker: string?,
	weight: number?, -- see Lamps
}
export type StreetOptions = LampOptions & { height: number?, pool: number? }
export type FaceOptions = LampOptions & { face: Enum.NormalId?, angle: number? }
export type AimOptions = LampOptions & { pool: number? }
export type ShaftOptions = { color: Color3?, width0: number?, width1: number?, strength: number? }

Rigs.colour = {
	sodium = Color3.fromRGB(255, 160, 74),
	tungsten = Color3.fromRGB(255, 217, 160),
	tube = Color3.fromRGB(242, 244, 248),
	warning = Color3.fromRGB(255, 59, 48),
}

local function undoable<T>(name: string, work: () -> T): T
	local id = ChangeHistoryService:TryBeginRecording(name)
	local ok, result = pcall(work)
	if id then
		ChangeHistoryService:FinishRecording(id, if ok then Enum.FinishRecordingOperation.Commit else Enum.FinishRecordingOperation.Cancel)
	end
	if not ok then
		error(result, 0)
	end
	return result :: T
end

local function mark(item: any, name: string): any
	item.Name = name
	CollectionService:AddTag(item, "LightKit")
	return item
end

-- Running a rig twice on one part replaces its light instead of doubling it.
local function replace(parent: Instance, name: string)
	for _, item in parent:GetChildren() do
		if item.Name == name and CollectionService:HasTag(item, "LightKit") then
			item.Parent = nil
		end
	end
end

-- Straight down to the ground, passing over what belongs to the fitting itself.
local function drop(head: BasePart, from: Vector3): number?
	local params = RaycastParams.new()
	local skip: { Instance } = { head }
	for _ = 1, 6 do
		params.FilterDescendantsInstances = skip
		local hit = workspace:Raycast(from, Vector3.new(0, -200, 0), params)
		if not hit then
			return nil
		elseif hit.Distance >= 4 then
			return hit.Distance
		end
		table.insert(skip, hit.Instance)
	end
	return nil
end

local function finish(light: any, o: LampOptions, brightness: number, range: number, colour: Color3, weight: number)
	light.Color = o.color or colour
	light.Brightness = o.brightness or brightness
	light.Range = math.min(120, o.range or range)
	light.Shadows = o.shadows == true
	light:SetAttribute("Full", light.Brightness)
	light:SetAttribute("Weight", o.weight or weight)
	if o.flicker then
		light:SetAttribute("Flicker", o.flicker)
		local glass = light:FindFirstAncestorWhichIsA("BasePart")
		if glass and glass.Material == Enum.Material.Neon then -- the glass flickers with its light
			local pointer = mark(Instance.new("ObjectValue"), "Glow")
			pointer.Value = glass
			pointer.Parent = light
		end
	end
	CollectionService:AddTag(light, "KitLamp")
end

local function spot(parent: Instance, at: CFrame, name: string): (Attachment, SpotLight)
	local socket = mark(Instance.new("Attachment"), name .. "Socket")
	socket.Parent = parent
	socket.WorldCFrame = at
	local light = mark(Instance.new("SpotLight"), name)
	light.Face = Enum.NormalId.Front -- along the socket's look direction
	light.Parent = socket
	return socket, light
end

-- A lamp over a street. Measures its own height; the pool on the ground defaults to as wide as the lamp is high, which
-- makes separate pools with dark between them. For an even street give a pool as wide as the lamps stand apart.
function Rigs.street(head: BasePart, given: StreetOptions?): SpotLight
	local o: StreetOptions = given or {}
	return undoable("Street lamp light", function()
		replace(head, "StreetLightSocket")
		local frame, size = head.CFrame, head.Size
		local tall = math.abs(frame.RightVector.Y) * size.X + math.abs(frame.UpVector.Y) * size.Y + math.abs(frame.LookVector.Y) * size.Z
		local bottom = head.Position - Vector3.new(0, tall / 2, 0) -- however the head is turned
		local height = o.height or drop(head, bottom)
		if not height then
			error(`no ground under {head:GetFullName()}: give a height`)
		end
		local pool = o.pool or height
		local _, light = spot(head, CFrame.lookAt(bottom, bottom - Vector3.yAxis, Vector3.zAxis), "StreetLight")
		light.Angle = math.clamp(LightMath.angleFor(height, pool), 20, 120)
		finish(light, o, 2, LightMath.rangeFor(height, pool), Rigs.colour.sodium, 1.5)
		return light
	end)
end

-- Neon and emissive surfaces light nothing. This gives a tube or sign the light it seems to throw,
-- in the tube's own colour. One light per piece, sized to it: one big light is cheaper than a row of small ones.
-- For a sign flat on a wall it would light the shop behind it: use Rigs.aim from the sign's lower edge, and give the
-- colour of the letters.
function Rigs.neon(tube: BasePart, given: LampOptions?): PointLight
	local o: LampOptions = given or {}
	return undoable("Neon light", function()
		replace(tube, "NeonLight")
		local s = tube.Size
		local long = math.max(s.X, s.Y, s.Z)
		local light = mark(Instance.new("PointLight"), "NeonLight")
		light.Parent = tube
		finish(light, o, 1.2, math.max(8, long * 1.2), tube.Color, 1)
		return light
	end)
end

-- Light spilling out of a window, shop mouth or screen. `face` is the side that looks at the street.
function Rigs.spill(pane: BasePart, given: FaceOptions?): SurfaceLight
	local o: FaceOptions = given or {}
	return undoable("Window spill", function()
		replace(pane, "Spill")
		local light = mark(Instance.new("SurfaceLight"), "Spill")
		light.Face = o.face or Enum.NormalId.Front
		light.Angle = o.angle or 100
		light.Parent = pane
		finish(light, o, 0.8, math.max(8, math.max(pane.Size.X, pane.Size.Z) * 1.5), Rigs.colour.tungsten, 0.7)
		return light
	end)
end

-- A narrow spot from one point at another: the small lamp on an arm over an advert, a beam on a statue.
function Rigs.aim(parent: BasePart, start: Vector3, target: Vector3, given: AimOptions?): SpotLight
	local o: AimOptions = given or {}
	return undoable("Aimed light", function()
		local away = (target - start).Magnitude
		local up = if math.abs((target - start).Unit.Y) > 0.98 then Vector3.zAxis else Vector3.yAxis
		local pool = o.pool or away
		local _, light = spot(parent, CFrame.lookAt(start, target, up), "AimedLight")
		light.Angle = math.clamp(LightMath.angleFor(away, pool), 10, 120)
		finish(light, o, 1.5, LightMath.rangeFor(away, pool), Rigs.colour.tungsten, 1)
		return light
	end)
end

-- Fakes light bouncing off what a lamp hits: a weak, wide light just off the surface, in the surface's tint.
function Rigs.bounce(parent: BasePart, at: Vector3, from: Light, surface: Color3, given: LampOptions?): PointLight
	local o: LampOptions = given or {}
	return undoable("Bounce light", function()
		local socket = mark(Instance.new("Attachment"), "BounceSocket")
		socket.Parent = parent
		socket.WorldPosition = at
		local light = mark(Instance.new("PointLight"), "Bounce")
		light.Parent = socket
		local reach = (from :: any).Range * 0.6
		finish(light, o, ((from:GetAttribute("Full") :: number?) or from.Brightness) * 0.25, reach, from.Color:Lerp(surface, 0.5), 0.6)
		return light
	end)
end

-- A visible shaft of light. It lights nothing and costs almost nothing. For soft edges set beam.Texture to a
-- white strip that fades out at both sides.
function Rigs.shaft(parent: BasePart, start: Vector3, finishAt: Vector3, given: ShaftOptions?): Beam
	local o: ShaftOptions = given or {}
	return undoable("Light shaft", function()
		local a = mark(Instance.new("Attachment"), "ShaftTop")
		a.Parent = parent
		a.WorldPosition = start
		local b = mark(Instance.new("Attachment"), "ShaftEnd")
		b.Parent = parent
		b.WorldPosition = finishAt
		local beam = mark(Instance.new("Beam"), "Shaft")
		local strength = o.strength or 0.12
		beam.Attachment0, beam.Attachment1 = a, b
		beam.Color = ColorSequence.new(o.color or Rigs.colour.tungsten)
		beam.Transparency = NumberSequence.new({
			NumberSequenceKeypoint.new(0, 1 - strength),
			NumberSequenceKeypoint.new(1, 1),
		})
		beam.Width0, beam.Width1 = o.width0 or 2, o.width1 or 8
		beam.LightEmission, beam.LightInfluence = 1, 0
		beam.FaceCamera = true
		beam.Parent = parent
		return beam
	end)
end

-- Removes what this kit made under `root`, and nothing else. Undo brings it back.
function Rigs.clear(root: Instance): number
	return undoable("Remove kit lights", function()
		local gone = 0
		for _, item in root:GetDescendants() do
			if CollectionService:HasTag(item, "LightKit") then
				item.Parent = nil
				gone += 1
			end
		end
		return gone
	end)
end

return Rigs
