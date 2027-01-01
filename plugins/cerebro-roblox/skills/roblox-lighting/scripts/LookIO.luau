--!strict
-- LookIO: read the place's light into a look, put a look on, and print one as code. Edit mode and play.
-- FIRST THING IN ANY JOB, in edit mode: LookIO.backup("approved") and print(LookIO.source(LookIO.capture())), and keep
-- both. A capture holds numbers only: Sky, Blur, ColorGrading and a second effect of one kind are in the backup alone.

local Lighting = game:GetService("Lighting")
local Looks = require(script.Parent.Looks)

local LookIO = {}

local CLASS: { [string]: string } = {
	Atmosphere = "Atmosphere",
	Bloom = "BloomEffect",
	Grade = "ColorCorrectionEffect",
	Rays = "SunRaysEffect",
	Dof = "DepthOfFieldEffect",
	Clouds = "Clouds",
}

local PROPS: { [string]: { string } } = {
	Lighting = { "ClockTime", "GeographicLatitude", "Brightness", "Ambient", "OutdoorAmbient", "ColorShift_Top", "ColorShift_Bottom", "ExposureCompensation", "EnvironmentDiffuseScale", "EnvironmentSpecularScale", "ShadowSoftness", "GlobalShadows" },
	Atmosphere = { "Density", "Offset", "Haze", "Glare", "Color", "Decay", "StartDistance" },
	Bloom = { "Enabled", "Intensity", "Size", "Threshold" },
	Grade = { "Enabled", "Brightness", "Contrast", "Saturation", "TintColor" },
	Rays = { "Enabled", "Intensity", "Spread" },
	Dof = { "Enabled", "FarIntensity", "NearIntensity", "FocusDistance", "InFocusRadius" },
	Clouds = { "Enabled", "Cover", "Density", "Color" },
}

local ORDER = { "Lighting", "Atmosphere", "Bloom", "Grade", "Rays", "Dof", "Clouds", "Lamps" }

-- Settings a running game cannot write. Set them in Studio's Properties window or its command bar.
local STUDIO_ONLY = { "LightingStyle", "PrioritizeLightingQuality" }

-- Every section with nothing to see. New effects start here, because Roblox gives them visible defaults, and
-- Director blends to and from it where a look names something the place does not have.
LookIO.NEUTRAL = {
	Atmosphere = { Density = 0, Offset = 0, Haze = 0, Glare = 0, StartDistance = 0, Color = Color3.fromRGB(199, 199, 199), Decay = Color3.fromRGB(106, 112, 125) },
	Bloom = { Enabled = true, Intensity = 0, Size = 24, Threshold = 2 },
	Grade = { Enabled = true, Brightness = 0, Contrast = 0, Saturation = 0, TintColor = Color3.new(1, 1, 1) },
	Rays = { Enabled = true, Intensity = 0, Spread = 1 },
	Dof = { Enabled = true, FarIntensity = 0, NearIntensity = 0, FocusDistance = 50, InFocusRadius = 50 },
	Clouds = { Enabled = true, Cover = 0, Density = 0, Color = Color3.new(1, 1, 1) },
	Lamps = { Level = 1 },
} :: Looks.Look

local MADE = "LightKitMade" -- attribute on effects this module created, so restore() can take them away again

-- The instance a section writes to. Clouds only draw under Terrain. When there are several of a class (a hurt flash
-- beside the grade), the one with the attribute LightKit = true or made by the kit is ours, else the first enabled one.
-- A switched-off effect belongs to somebody else and is left alone.
function LookIO.target(section: string, create: boolean?): Instance?
	if section == "Lighting" then
		return Lighting
	end
	local class = CLASS[section]
	if not class then
		return nil
	end
	local home: Instance = if section == "Clouds" then workspace.Terrain else Lighting
	local found: Instance?, score = nil, 0
	for _, item in home:GetChildren() do
		if item.ClassName == class then
			local ours = item:GetAttribute("LightKit") or item:GetAttribute(MADE)
			local points = if ours then 3 elseif not item:IsA("PostEffect") or item.Enabled then 2 else 0
			if points > score then
				found, score = item, points
			end
		end
	end
	if not found and create then
		local made = Instance.new(class :: any) :: Instance
		for key, value in LookIO.NEUTRAL[section] do
			(made :: any)[key] = value
		end
		made:SetAttribute(MADE, true)
		made.Parent = home
		found = made
	end
	return found
end

-- Copies of everything under Lighting, and the clouds, in ServerStorage.LightBackup.<name>. They do nothing there.
-- To go back: LookIO.restore(captured), then swap in by hand what the capture does not hold.
function LookIO.backup(name: string): Instance
	local storage = game:GetService("ServerStorage")
	local all = storage:FindFirstChild("LightBackup") or Instance.new("Folder")
	all.Name = "LightBackup"
	all.Parent = storage
	assert(not all:FindFirstChild(name), `there is a backup called "{name}" already`)
	local folder = Instance.new("Folder")
	folder.Name = name
	for _, item in Lighting:GetChildren() do
		local copy = item:Clone()
		if copy then
			copy.Parent = folder
		end
	end
	local clouds = LookIO.target("Clouds")
	if clouds then
		clouds:Clone().Parent = folder
	end
	folder.Parent = all
	return folder
end

function LookIO.capture(): Looks.Look
	local out: Looks.Look = {}
	for section, props in PROPS do
		local target = LookIO.target(section)
		if target then
			local made: Looks.Section = {}
			for _, key in props do
				local ok, value = pcall(function()
					return (target :: any)[key]
				end)
				if ok then
					made[key] = value
				end
			end
			out[section] = made
		end
	end
	return out
end

-- Puts a look on at once and returns what it could not write. For slow changes in play use Director.
function LookIO.apply(look: Looks.Look): { string }
	local refused = {}
	for section, values in look do
		local target = LookIO.target(section, true)
		if target then
			for key, value in values do
				local ok, why = pcall(function()
					(target :: any)[key] = value
				end)
				if not ok then
					table.insert(refused, `{section}.{key}: {why}`)
				end
			end
		end
	end
	return refused
end

-- Puts a captured light back, and removes effects this kit has added since.
function LookIO.restore(captured: Looks.Look)
	for section in CLASS do
		if not captured[section] then
			local extra = LookIO.target(section)
			if extra and extra:GetAttribute(MADE) then
				extra:Destroy()
			end
		end
	end
	LookIO.apply(captured)
end

local function literal(value: any): string
	if typeof(value) == "Color3" then
		return string.format("rgb(%d, %d, %d)", math.round(value.R * 255), math.round(value.G * 255), math.round(value.B * 255))
	elseif type(value) == "number" then
		return (string.format("%.4f", value):gsub("0+$", ""):gsub("%.$", ""))
	end
	return tostring(value)
end

-- The look as code to paste into Looks.all.
function LookIO.source(look: Looks.Look, name: string?): string
	local lines = { `{name or "captured"} = \{` }
	for _, section in ORDER do
		local values = look[section]
		if values then
			local bits, seen = {}, {}
			for _, key in PROPS[section] or {} do
				if values[key] ~= nil then
					seen[key] = true
					table.insert(bits, `{key} = {literal(values[key])}`)
				end
			end
			for key, value in values do
				if not seen[key] then
					table.insert(bits, `{key} = {literal(value)}`)
				end
			end
			table.insert(lines, `\t{section} = \{ {table.concat(bits, ", ")} \},`)
		end
	end
	table.insert(lines, "},")
	for _, key in STUDIO_ONLY do
		local ok, value = pcall(function()
			return (Lighting :: any)[key]
		end)
		table.insert(lines, `-- Studio only: Lighting.{key} = {if ok then tostring(value) else "unreadable"}`)
	end
	return table.concat(lines, "\n")
end

return LookIO
