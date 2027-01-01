--!strict
-- Flicker: how a lamp's brightness moves, as a factor of its own full brightness. Pure.
-- Every client gives the same answer for the same seed and server time, so nothing is sent over the network.
-- The usual photosensitivity limit is three flashes in any second. The fastest pattern here, "faulty", makes two.

local Flicker = {}

export type Kind = "hum" | "faulty" | "flame" | "pulse" | "blink"

local DAY = 86400

-- 0-1, the same on every machine (whole-number mixing, no sin()).
local function hash(a: number, b: number): number
	local n = bit32.bxor((a * 374761393) % 4294967296, (b * 668265263) % 4294967296)
	n = (bit32.bxor(n, bit32.rshift(n, 13)) % 65536) * 60493 + bit32.rshift(n, 16) * 29
	n = bit32.bxor(n % 4294967296, bit32.rshift(n % 4294967296, 15))
	return (n % 1048576) / 1048576
end

-- Smooth noise, 0-1, changing `rate` times a second.
local function drift(seed: number, t: number, rate: number): number
	local x = t * rate
	local i = math.floor(x)
	local f = x - i
	f = f * f * (3 - 2 * f)
	return hash(seed, i) * (1 - f) + hash(seed, i + 1) * f
end

-- A stable seed from a place in the world, so a lamp keeps its habit when it streams out and back.
function Flicker.seed(x: number, y: number, z: number): number
	return math.floor(x * 2 + 0.5) % 65536 * 31 + math.floor(y * 2 + 0.5) % 65536 * 17 + math.floor(z * 2 + 0.5) % 65536
end

-- calm: the player asked for less motion, so nothing jumps.
function Flicker.factor(kind: string?, seed: number, now: number, calm: boolean?): number
	local t = now % DAY
	if kind == "hum" then -- a tired tube: barely there, felt more than seen
		return 0.92 + 0.08 * drift(seed, t, 7)
	elseif kind == "faulty" then -- steady for seconds, then a short fit
		if calm then
			return 0.85
		end
		local cycle = 6 + 5 * hash(seed, 1)
		local turn = t / cycle + hash(seed, 2)
		local local_t = (turn % 1) * cycle
		if local_t > 1.62 then
			return 1
		end
		local slot = math.floor(local_t / 0.27) -- off and on again takes two slots: just under two flashes a second
		return if slot % 2 == 0 and hash(seed + math.floor(turn), slot) > 0.35 then 0.12 else 0.9
	elseif kind == "flame" then
		return if calm then 0.9 else 0.72 + 0.28 * (0.65 * drift(seed, t, 3) + 0.35 * drift(seed + 7, t, 8))
	elseif kind == "pulse" then -- machinery, a sign breathing
		return if calm then 0.8 else 0.7 + 0.3 * math.sin((t / 3.2 + hash(seed, 3)) * 2 * math.pi)
	elseif kind == "blink" then -- warning and roof lamps, all in step
		return if calm or t % 2 < 1 then 1 else 0.05
	end
	return 1
end

return Flicker
