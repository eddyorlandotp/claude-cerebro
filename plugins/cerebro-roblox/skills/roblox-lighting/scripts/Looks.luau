--!strict
-- Looks: whole lighting set-ups as data, and the sums that blend them. Pure (needs only Color3).
--
-- A look has sections: Lighting, Atmosphere, Bloom, Grade (colour correction), Rays, Dof, Clouds, Lamps.
-- It may be partial: whatever it leaves out stays as the look underneath it. A zone look should hold
-- only what differs indoors. `Looks.from` says where each set of numbers comes from.
-- LightingStyle and PrioritizeLightingQuality are not here: no running script may write them.

export type Section = { [string]: any }
export type Look = { [string]: Section }
export type Mark = { at: number, look: Look }

local Looks = {}
local rgb = Color3.fromRGB

Looks.all = {
	-- ROBLOX'S OWN (create.roblox.com/docs, use-case tutorials and templates) ---------------------------------
	campfireEvening = {
		Lighting = { ClockTime = 17, Ambient = rgb(156, 136, 176), OutdoorAmbient = rgb(156, 136, 176), EnvironmentDiffuseScale = 1, EnvironmentSpecularScale = 1 },
		Atmosphere = { Density = 0.272, Haze = 1, Color = rgb(85, 78, 54) },
	},
	cabinInterior = {
		Lighting = { ClockTime = 15.6, GeographicLatitude = -37, Ambient = rgb(83, 70, 57), ExposureCompensation = 0.5, EnvironmentDiffuseScale = 1, EnvironmentSpecularScale = 1 },
		Atmosphere = { Density = 0.5 },
		Grade = { Contrast = 0.05, Saturation = 0.1 },
		Rays = { Intensity = 0.023, Spread = 0.266 },
	},
	laserTag = {
		Lighting = { ClockTime = 8.73, GeographicLatitude = -18, Ambient = rgb(26, 34, 36), OutdoorAmbient = rgb(26, 34, 36), ShadowSoftness = 0.15 },
		Atmosphere = { Density = 0.285, Offset = 0.65, Decay = rgb(254, 254, 254), Glare = 0.3, Haze = 2 },
		Bloom = { Intensity = 1.5, Size = 56 },
		Dof = { FarIntensity = 0.05 },
	},
	island = {
		Lighting = { ClockTime = 9, GeographicLatitude = 78, Ambient = rgb(16, 16, 16), OutdoorAmbient = rgb(134, 158, 190), ColorShift_Top = rgb(196, 222, 255), ShadowSoftness = 0 },
		Atmosphere = { Density = 0.375, Offset = 0.17 },
	},

	-- PUBLISHED BY OTHER MAKERS -------------------------------------------------------------------------------
	golden = {
		Lighting = { ClockTime = 17.8, Brightness = 2, OutdoorAmbient = rgb(255, 150, 90), ColorShift_Top = rgb(255, 170, 100) },
		Atmosphere = { Density = 0.35, Haze = 2, Glare = 1 },
	},
	lowSun = {
		Lighting = { ClockTime = 17, GeographicLatitude = 45, Brightness = 1.6, EnvironmentDiffuseScale = 0.3, EnvironmentSpecularScale = 0.1 },
		Atmosphere = { Density = 0.1, Offset = 0.3, Haze = 2, Color = rgb(200, 215, 230), Decay = rgb(130, 120, 110) },
		Grade = { Brightness = -0.02, Contrast = 0.01, Saturation = -0.12 },
		Bloom = { Intensity = 0.1, Size = 28, Threshold = 1.1 },
		Rays = { Intensity = 0.05, Spread = 0.6 },
	},
	contrastDay = {
		Lighting = { Brightness = 3.25, Ambient = rgb(30, 30, 30), OutdoorAmbient = rgb(30, 30, 30), ExposureCompensation = -0.25, EnvironmentDiffuseScale = 0.85, EnvironmentSpecularScale = 0.65 },
	},
	dimHall = {
		Lighting = { Ambient = rgb(40, 36, 30), ExposureCompensation = -0.5 },
		Atmosphere = { Density = 0.3, Haze = 1.5, Color = rgb(120, 110, 90) },
		Grade = { Saturation = -0.2, Contrast = 0.1, TintColor = rgb(255, 240, 215) },
	},
	brightOffice = {
		Lighting = { Ambient = rgb(150, 140, 110), ExposureCompensation = 0.4 },
		Atmosphere = { Density = 0.15, Haze = 0.5 },
		Grade = { Saturation = -0.15, Contrast = -0.05 },
	},
	horror = {
		Lighting = { Brightness = 0.3, Ambient = rgb(10, 10, 14), OutdoorAmbient = rgb(8, 8, 12) },
		Atmosphere = { Density = 0.55, Offset = 0.1, Haze = 2, Color = rgb(20, 20, 28), Decay = rgb(10, 10, 15) },
		Grade = { Saturation = -0.35, Contrast = 0.15, Brightness = -0.05 },
	},

	-- STARTING POINTS WRITTEN FOR THIS KIT --------------------------------------------------------------------
	-- Reasoned from the sources, never seen on a screen. Expect to move every number.
	neonDusk = { -- last orange behind the towers, signs taking over
		Lighting = { ClockTime = 17.7, Brightness = 1.6, Ambient = rgb(24, 24, 32), OutdoorAmbient = rgb(74, 66, 88), ColorShift_Top = rgb(60, 32, 14), ExposureCompensation = 0.1, EnvironmentDiffuseScale = 0.6, EnvironmentSpecularScale = 1, ShadowSoftness = 0.25 },
		Atmosphere = { Density = 0.34, Offset = 0.2, Haze = 1.8, Glare = 0.35, Color = rgb(150, 122, 116), Decay = rgb(92, 70, 84), StartDistance = 150 },
		Bloom = { Intensity = 0.35, Size = 24, Threshold = 1.35 },
		Grade = { Brightness = 0, Contrast = 0.06, Saturation = -0.05, TintColor = rgb(255, 250, 244) },
		Lamps = { Level = 0.7 },
	},
	neonNight = { -- signs are the key lights, the sky only separates roofs from air
		Lighting = { ClockTime = 0, Brightness = 0.5, Ambient = rgb(14, 17, 26), OutdoorAmbient = rgb(26, 32, 48), ColorShift_Top = rgb(0, 0, 0), ExposureCompensation = 0.2, EnvironmentDiffuseScale = 0.4, EnvironmentSpecularScale = 1, ShadowSoftness = 0.3 },
		Atmosphere = { Density = 0.36, Offset = 0.2, Haze = 1.7, Glare = 0, Color = rgb(34, 42, 62), Decay = rgb(18, 22, 36), StartDistance = 120 },
		Bloom = { Intensity = 0.45, Size = 26, Threshold = 1.4 },
		Grade = { Brightness = 0, Contrast = 0.08, Saturation = -0.03, TintColor = rgb(246, 249, 255) },
		Lamps = { Level = 1 },
	},
	blueHour = {
		Lighting = { ClockTime = 18.3, Brightness = 0.7, Ambient = rgb(20, 25, 38), OutdoorAmbient = rgb(58, 74, 108), ColorShift_Top = rgb(0, 0, 0), ExposureCompensation = 0.15, EnvironmentDiffuseScale = 0.6, EnvironmentSpecularScale = 1 },
		Atmosphere = { Density = 0.32, Offset = 0.2, Haze = 1.2, Glare = 0, Color = rgb(84, 104, 140), Decay = rgb(50, 60, 88), StartDistance = 150 },
		Lamps = { Level = 0.9 },
	},
	wetOvercast = { -- no sun to speak of: shape comes from the sky and from things that shine
		Lighting = { Brightness = 0.6, Ambient = rgb(36, 41, 46), OutdoorAmbient = rgb(96, 106, 114), ColorShift_Top = rgb(0, 0, 0), ExposureCompensation = 0, EnvironmentDiffuseScale = 0.8, EnvironmentSpecularScale = 1, ShadowSoftness = 0.6 },
		Atmosphere = { Density = 0.42, Offset = 0.15, Haze = 2.2, Glare = 0, Color = rgb(138, 148, 154), Decay = rgb(98, 106, 114), StartDistance = 60 },
		Grade = { Contrast = 0.04, Saturation = -0.12 },
		Lamps = { Level = 0.6 },
	},
	underground = { -- zone look: shut the sky out, then light it with lamps
		Lighting = { Brightness = 0, Ambient = rgb(12, 14, 17), OutdoorAmbient = rgb(12, 14, 17), EnvironmentDiffuseScale = 0, EnvironmentSpecularScale = 0.4 },
		Atmosphere = { Density = 0.4, Haze = 0, Color = rgb(30, 34, 38), StartDistance = 30 },
		Lamps = { Level = 1 },
	},
	cleanLab = { -- zone look: even, cool, almost no colour, one accent left to the props
		Lighting = { Ambient = rgb(92, 97, 104), OutdoorAmbient = rgb(92, 97, 104), ExposureCompensation = 0.2, EnvironmentSpecularScale = 1 },
		Grade = { Saturation = -0.1, Contrast = 0.03, TintColor = rgb(246, 250, 255) },
		Lamps = { Level = 1 },
	},
} :: { [string]: Look }

Looks.from = {
	campfireEvening = "Roblox docs, enhance outdoor environments",
	cabinInterior = "Roblox docs, enhance indoor environments (their latitude 323 is -37)",
	laserTag = "Roblox laser tag template",
	island = "Roblox docs, island sample",
	golden = "bloxdevguides.com, Dec 2026 (guide site, no named author)",
	lowSun = "devforum.roblox.com/t/4075958 (its maker was asking how to improve it)",
	contrastDay = "devforum.roblox.com/t/1104439",
	dimHall = "simplified.media, Oct 2026",
	brightOffice = "simplified.media, Oct 2026",
	horror = "generalistprogrammer.com",
	neonDusk = "kit, untested",
	neonNight = "kit, untested",
	blueHour = "kit, untested",
	wetOvercast = "kit, untested",
	underground = "kit, after devforum.roblox.com/t/3318168",
	cleanLab = "kit, untested",
} :: { [string]: string }

local function blend(key: string, a: any, b: any, t: number): any
	if a == nil or b == nil then
		return if a == nil then b else a
	elseif key == "ClockTime" then -- the short way round midnight
		local gap = (b - a + 12) % 24 - 12
		return (a + gap * t) % 24
	elseif type(a) == "number" and type(b) == "number" then
		return a + (b - a) * t
	elseif typeof(a) == "Color3" and typeof(b) == "Color3" then
		return (a :: Color3):Lerp(b, t)
	end
	return if t < 0.5 then a else b -- booleans and enums can only switch
end

-- `a` at t = 0, `b` at t = 1.
function Looks.mix(a: Look, b: Look, t: number): Look
	local out: Look = {}
	for name, section in a do
		local other = b[name] or {}
		local made: Section = {}
		for key, value in section do
			made[key] = blend(key, value, other[key], t)
		end
		out[name] = made
	end
	for name, section in b do
		local made = out[name] or {}
		for key, value in section do
			if made[key] == nil then
				made[key] = value
			end
		end
		out[name] = made
	end
	return out
end

-- `over` laid on top of `under`; what `over` leaves out shows through.
function Looks.merge(under: Look, over: Look): Look
	local out: Look = {}
	for name, section in under do
		out[name] = table.clone(section)
	end
	for name, section in over do
		local made = out[name] or {}
		for key, value in section do
			made[key] = value
		end
		out[name] = made
	end
	return out
end

-- The look at a time of day from marks sorted by `at` (hours). Wraps past midnight.
function Looks.at(track: { Mark }, clock: number): Look
	local n = #track
	assert(n > 0, "a day track needs at least one mark")
	local before, after = track[n], track[1]
	for i, mark in track do
		if mark.at <= clock then
			before, after = mark, track[i % n + 1]
		end
	end
	local span = (after.at - before.at) % 24
	if span == 0 then
		return before.look
	end
	return Looks.mix(before.look, after.look, ((clock - before.at) % 24) / span)
end

return Looks
