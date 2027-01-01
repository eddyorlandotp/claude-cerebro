--!strict
-- LightMath: the sums behind placing a sun and lamps. Pure, no Roblox objects, safe anywhere.
--
-- Axes: Roblox north is -Z, east is +X, up is +Y. Angles are degrees.
-- The sun formula is the community's (not in Roblox's docs). Check it once in your Studio:
--   print(game.Lighting:GetSunDirection(), LightMath.sunDirection(game.Lighting.ClockTime, game.Lighting.GeographicLatitude))

local LightMath = {}

local TILT = 23.5 -- Roblox's fixed axial tilt

-- Where the sun stands for a ClockTime and GeographicLatitude, as a unit direction pointing AT the sun.
function LightMath.sunDirection(clock: number, latitude: number): (number, number, number)
	local hour = math.rad((clock - 6) * 15)
	local lean = math.rad(latitude - TILT)
	return math.cos(hour), math.sin(hour) * math.cos(lean), math.sin(hour) * math.sin(lean)
end

-- Height above the horizon and compass bearing (0 north, 90 east, 180 south, 270 west).
function LightMath.sunAngles(clock: number, latitude: number): (number, number)
	local x, y, z = LightMath.sunDirection(clock, latitude)
	return math.deg(math.asin(math.clamp(y, -1, 1))), math.deg(math.atan2(x, -z)) % 360
end

-- The other way round: which ClockTime and GeographicLatitude put the sun at this height and bearing.
-- Use it to aim light down a street: bearing = the direction the light should come FROM.
function LightMath.sunFor(height: number, bearing: number): (number, number)
	local h, b = math.rad(height), math.rad(bearing)
	local x, y, z = math.cos(h) * math.sin(b), math.sin(h), -math.cos(h) * math.cos(b)
	local clock = 6 + math.deg(math.acos(math.clamp(x, -1, 1))) / 15
	local latitude = math.deg(math.atan2(z, y)) + TILT
	return clock, (latitude + 180) % 360 - 180
end

-- Diameter of the pool a downward spot makes on flat ground, and the Angle that gives a wanted pool.
function LightMath.pool(height: number, angle: number): number
	return 2 * height * math.tan(math.rad(math.min(angle, 170)) / 2)
end

function LightMath.angleFor(height: number, diameter: number): number
	return 2 * math.deg(math.atan(diameter / 2 / height))
end

-- The Range a spot needs so the rim of its pool is still lit, not only the middle.
-- Light fades to nothing at Range, so reach past the rim by `spare` (1.35 is a starting point).
function LightMath.rangeFor(height: number, diameter: number, spare: number?): number
	return math.min(120, math.sqrt(height ^ 2 + (diameter / 2) ^ 2) * (spare or 1.35))
end

-- Colour of a glowing body at a temperature: 1900 candle, 2100 sodium, 2700 tungsten, 4000 office, 6500 day, 9000 cold sky.
-- Tanner Helland's published fit, 0-255 each.
function LightMath.kelvin(k: number): (number, number, number)
	local t = math.clamp(k, 1000, 40000) / 100
	local r = if t <= 66 then 255 else 329.698727446 * (t - 60) ^ -0.1332047592
	local g = if t <= 66 then 99.4708025861 * math.log(t) - 161.1195681661 else 288.1221695283 * (t - 60) ^ -0.0755148492
	local b = if t >= 66 then 255 elseif t <= 19 then 0 else 138.5177312231 * math.log(t - 10) - 305.0447927307
	local function byte(v: number): number
		return math.round(math.clamp(v, 0, 255))
	end
	return byte(r), byte(g), byte(b)
end

-- How bright a colour reads to the eye, 0-1 (sRGB in 0-1). Use it to compare a sign with its wall.
function LightMath.value(r: number, g: number, b: number): number
	return 0.2126 * r + 0.7152 * g + 0.0722 * b
end

return LightMath
