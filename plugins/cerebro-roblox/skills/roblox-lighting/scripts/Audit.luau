--!strict
-- Audit: reads a place's lighting and says what looks wrong. Changes nothing. Edit mode or play.
--   print(require(Kit.Audit).report())            whole place
--   print(require(Kit.Audit).report(someModel))   one part of it

local CollectionService = game:GetService("CollectionService")
local Lighting = game:GetService("Lighting")

local LightMath = require(script.Parent.LightMath)

local Audit = {}

type Square = { key: string, count: number }

local CELL = 100 -- studs, for finding crowded spots
local EXAMPLES = 3

local function value(c: Color3): number
	return LightMath.value(c.R, c.G, c.B)
end

local function read(item: Instance, key: string): any
	local ok, got = pcall(function()
		return (item :: any)[key]
	end)
	return if ok then got else nil
end

function Audit.report(root: Instance?): string
	local lines: { string } = {}
	local found: { [string]: { Instance } } = {}
	local function flag(why: string, item: Instance)
		found[why] = found[why] or {}
		table.insert(found[why], item)
	end
	local function say(text: string)
		table.insert(lines, text)
	end

	-- Lights -------------------------------------------------------------------------------------------------
	local total: { [string]: number } = { PointLight = 0, SpotLight = 0, SurfaceLight = 0 }
	local shadowed, off, neon, casters, signs = 0, 0, 0, 0, 0
	local cells: { [string]: number } = {}
	for _, item in (root or workspace):GetDescendants() do
		if item:IsA("Light") then
			local light = item :: any
			total[item.ClassName] = (total[item.ClassName] or 0) + 1
			local parent = item.Parent
			local at: Vector3? = nil
			if parent and parent:IsA("BasePart") then
				at = parent.Position
			elseif parent and parent:IsA("Attachment") then
				at = parent.WorldPosition
			else
				flag("lights nothing: a light must sit directly in a part or an Attachment", item)
			end
			if not light.Enabled then
				off += 1
				continue
			end
			if at then
				local key = `{math.floor(at.X / CELL) * CELL}, {math.floor(at.Z / CELL) * CELL}`
				cells[key] = (cells[key] or 0) + 1
			end
			if light.Shadows then
				shadowed += 1
				if item:IsA("PointLight") then
					flag("shadow on a PointLight, the dearest kind: use a SpotLight under 120 degrees if one side is enough", item)
				elseif light.Angle > 120 then
					flag("shadow on a cone wider than 120 degrees costs about as much as a PointLight", item)
				end
				if light.Range > 60 then
					flag("shadow with a Range over 60: cost climbs steeply with range", item)
				end
			end
			if not CollectionService:HasTag(item, "KitLamp") then
				flag("not tagged KitLamp, so the lamp budget does not manage it", item)
			elseif item:GetAttribute("Full") == nil then
				flag("KitLamp without the attribute Full", item)
			end
			local model = item:FindFirstAncestorWhichIsA("Model")
			while model do
				local lod = read(model, "LevelOfDetail")
				if lod and lod.Name == "SLIM" then
					flag("inside a SLIM model: the light disappears when the model is shown from far away", item)
					break
				end
				model = model:FindFirstAncestorWhichIsA("Model")
			end
		elseif item:IsA("SurfaceGui") then
			signs += if item.Enabled then 1 else 0
		elseif item:IsA("BasePart") then
			if item.Material == Enum.Material.Neon then
				neon += 1
				if value(item.Color) > 0.85 then
					flag("Neon this pale reads as plain white: use a deeper colour", item)
				end
			end
			if item.CastShadow then
				local s = item.Size
				if item.Transparency >= 0.95 then
					flag("invisible part that still casts a shadow", item)
				elseif math.max(s.X, s.Y, s.Z) < 1 then
					casters += 1
				end
			end
		end
	end
	say(`LIGHTS  point {total.PointLight}, spot {total.SpotLight}, surface {total.SurfaceLight}; {shadowed} may cast shadows; {off} switched off; {neon} Neon parts; {signs} SurfaceGuis`)
	if signs > 20 and total.PointLight + total.SpotLight + total.SurfaceLight - off > 50 then
		say("  ! many SurfaceGuis and many lights together: one report fell from 125 to 15 fps. Measure it here (Measure.ab)")
	end
	local busy: { Square } = {}
	for key, count in cells do
		table.insert(busy, { key = key, count = count })
	end
	table.sort(busy, function(a: Square, b: Square)
		return a.count > b.count
	end)
	for i = 1, math.min(3, #busy) do
		say(`  busiest {CELL}-stud square {i}: {busy[i].count} lights near x, z = {busy[i].key}`)
	end
	if casters > 0 then
		say(`  {casters} parts under 1 stud cast shadows; turning CastShadow off on them is free speed`)
	end

	-- The place's own light ----------------------------------------------------------------------------------
	local L = Lighting
	say(`LIGHTING  style {tostring(read(L, "LightingStyle"))}, keep quality {tostring(read(L, "PrioritizeLightingQuality"))}, clock {string.format("%.2f", L.ClockTime)}, latitude {string.format("%.1f", L.GeographicLatitude)}, sun {L.Brightness}, exposure {L.ExposureCompensation}`)
	local height, bearing = LightMath.sunAngles(L.ClockTime, L.GeographicLatitude)
	say(string.format("  sun %.0f degrees high, from bearing %.0f (0 north, 90 east)", height, bearing))
	local a, o = L.Ambient, L.OutdoorAmbient
	if o.R < a.R - 0.004 or o.G < a.G - 0.004 or o.B < a.B - 0.004 then
		say("  ! OutdoorAmbient is darker than Ambient in a channel; Roblox raises it to match, so the number lies")
	end
	if value(a) > 0.45 then
		say("  ! Ambient is high: it lifts every shadow equally and flattens the picture. Light the dark places instead")
	end
	if L.EnvironmentSpecularScale == 0 then
		say("  ! EnvironmentSpecularScale is 0: metal and wet surfaces have nothing to reflect")
	end
	if math.abs(L.ExposureCompensation) > 1.5 then
		say("  ! exposure is doing the work of the lights")
	end
	if not L.GlobalShadows then
		say("  ! GlobalShadows is off: no sun shadows, and OutdoorAmbient is ignored")
	end

	local count: { [string]: number } = {}
	for _, item in L:GetChildren() do
		count[item.ClassName] = (count[item.ClassName] or 0) + 1
		if item:IsA("Atmosphere") then
			if item.Density == 0 and read(item, "StartDistance") and (item :: any).StartDistance > 0 then
				say("  ! Atmosphere.StartDistance does nothing while Density is 0")
			end
			if item.Haze == 0 and item.Glare > 0 then
				say("  ! Atmosphere.Glare needs Haze above 0")
			end
			if L.FogEnd < 100000 then
				say("  ! the old FogEnd is set but an Atmosphere hides it")
			end
		elseif item:IsA("BloomEffect") and item.Enabled and item.Threshold <= 1 and item.Intensity > 0 then
			say("  ! Bloom with a Threshold of 1 or less makes ordinary surfaces glow, not only lights")
		end
	end
	for _, class in { "Atmosphere", "Sky", "BlurEffect", "ColorGradingEffect" } do
		if (count[class] or 0) > 1 then
			say(`  ! {count[class]} of {class} under Lighting: only one is used`)
		end
	end

	-- Findings -----------------------------------------------------------------------------------------------
	local order: { string } = {}
	for why in found do
		table.insert(order, why)
	end
	table.sort(order, function(x, y)
		return #found[x] > #found[y]
	end)
	say(if #order > 0 then "FINDINGS" else "FINDINGS  none")
	for _, why in order do
		local list = found[why]
		say(`  {#list} x {why}`)
		for i = 1, math.min(EXAMPLES, #list) do
			say(`      {list[i]:GetFullName()}`)
		end
	end
	return table.concat(lines, "\n")
end

return Audit
