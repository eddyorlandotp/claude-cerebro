--!strict
-- Probe: what this Studio, today, really lets you write. Roblox ships properties before they work, and documents some
-- as writable that are not. Each test writes a value, reads it back and restores it.
--   print(require(Kit.Probe).run())
-- "writes" means the property took the value. It does not prove the renderer uses it: look at the picture too.

local Lighting = game:GetService("Lighting")

local Probe = {}

type Test = { on: string, key: string, value: any, note: string }

local TESTS: { Test } = {
	{ on = "Lighting", key = "LightingStyle", value = "Soft", note = "Studio only; a running game is refused" },
	{ on = "Lighting", key = "PrioritizeLightingQuality", value = false, note = "Studio only; a running game is refused" },
	{ on = "Lighting", key = "LightAttenuationMode", value = "Realistic", note = "not released on 28 Dec 2026" },
	{ on = "Lighting", key = "AmbientOcclusionIntensity", value = 0.5, note = "Early Access on 28 Dec 2026" },
	{ on = "Atmosphere", key = "StartDistance", value = 250, note = "live since 9 Dec 2026" },
	{ on = "ColorCorrectionEffect", key = "ColorLutIntensity", value = 0.5, note = "not released on 28 Dec 2026" },
	{ on = "PointLight", key = "Range", value = 120, note = "120 is the most since Sep 2025" },
	{ on = "PointLight", key = "Range", value = 200, note = "should come back as 120" },
	{ on = "SpotLight", key = "Angle", value = 180, note = "" },
	{ on = "Decal", key = "EmissiveStrength", value = 2, note = "reported to do nothing in Sep 2026: check the picture" },
	{ on = "SurfaceAppearance", key = "EmissiveStrength", value = 2, note = "live since 12 Feb 2026" },
	{ on = "Beam", key = "Brightness", value = 5, note = "" },
	{ on = "ColorGradingEffect", key = "TonemapperPreset", value = "Retro", note = "" },
}

local function short(value: any): string
	return if type(value) == "number" then string.format("%.4g", value) else tostring(value)
end

function Probe.run(): string
	local lines: { string } = {}
	for _, test in TESTS do
		local made: Instance? = nil
		local result: string
		local ok, why = pcall(function()
			local item: any = Lighting
			if test.on ~= "Lighting" then
				made = Instance.new(test.on :: any)
				item = made
			end
			local was = item[test.key]
			local wrote, refused = pcall(function()
				item[test.key] = test.value
			end)
			local got = item[test.key]
			pcall(function()
				item[test.key] = was
			end)
			if not wrote then
				result = `REFUSED ({refused})`
			elseif short(got) == short(test.value) or (typeof(got) == "EnumItem" and got.Name == test.value) then
				result = "writes"
			else
				result = `became {short(got)}`
			end
		end)
		if not ok then
			result = `MISSING ({why})`
		end
		if made then
			made:Destroy()
		end
		table.insert(lines, `{test.on}.{test.key} = {short(test.value)}: {result}{if test.note ~= "" then `   [{test.note}]` else ""}`)
	end
	return table.concat(lines, "\n")
end

return Probe
