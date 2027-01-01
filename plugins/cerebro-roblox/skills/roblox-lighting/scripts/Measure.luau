--!strict
-- Measure: what a lighting choice costs, on this machine, from this camera. Run on the client in a playtest.
--   print(Measure.ab("lamp shadows", function() start({ shadows = 4 }) end, function() start({ shadows = 0 }) end))
-- It ends on the first state, so put the normal one first. To change lamps, restart Lamps with other options from the
-- script that owns it: switching lights by hand is undone a quarter of a second later.
-- Before trusting it: set graphics quality by hand (automatic quality moves while you measure), stand still,
-- and repeat on the weakest PC you support. It yields for about 25 seconds.

local RunService = game:GetService("RunService")
local Stats = game:GetService("Stats")

local Measure = {}

type Reading = { [string]: number }

local MS = { "RenderGPUFrameTime", "RenderCPUFrameTime" } -- not FrameTime: a frame-rate cap hides the difference
local COUNTS = { "SceneDrawcallCount", "SceneTriangleCount", "ShadowsDrawcallCount", "ShadowsTriangleCount" }
local ORDER = { false, true, true, false, false, true, true, false } -- so slow drift falls on both sides alike

local function median(list: { number }): number
	table.sort(list)
	local n = #list
	if n == 0 then
		return 0
	end
	return if n % 2 == 1 then list[(n + 1) // 2] else (list[n // 2] + list[n // 2 + 1]) / 2
end

-- Medians over some seconds. Times come back in milliseconds (Roblox documents FrameTime in seconds and says nothing
-- of the other two: if they read a thousand times too large, drop the * 1000).
function Measure.sample(seconds: number): Reading
	local heap: { [string]: { number } } = {}
	local ends = os.clock() + seconds
	while os.clock() < ends do
		RunService.PreRender:Wait()
		for _, key in MS do
			heap[key] = heap[key] or {}
			table.insert(heap[key], (Stats :: any)[key] * 1000)
		end
		for _, key in COUNTS do
			heap[key] = heap[key] or {}
			table.insert(heap[key], (Stats :: any)[key])
		end
	end
	local out: Reading = {}
	for key, list in heap do
		out[key] = median(list)
	end
	return out
end

-- Swaps between two states, B being the one in question. A difference no larger than the noise is no difference.
function Measure.ab(label: string, setA: () -> (), setB: () -> (), seconds: number?): string
	local a: { Reading }, b: { Reading } = {}, {}
	for _, isB in ORDER do
		if isB then
			setB()
		else
			setA()
		end
		task.wait(0.8) -- shadow maps and streaming settle
		table.insert(if isB then b else a, Measure.sample(seconds or 2))
	end
	setA()

	local lines = { `{label}  (A, B, difference, noise)` }
	local function row(key: string, form: string)
		local function side(readings: { Reading }): (number, number)
			local list = {}
			for _, r in readings do
				table.insert(list, r[key] or 0)
			end
			local mid = median(list) -- sorts, so the ends are the extremes
			return mid, list[#list] - list[1]
		end
		local ma, sa = side(a)
		local mb, sb = side(b)
		local noise = math.max(sa, sb)
		local verdict = if math.abs(mb - ma) <= noise then "within noise" else "real"
		table.insert(lines, string.format(`  %-22s {form}  {form}  {form}  {form}  %s`, key, ma, mb, mb - ma, noise, verdict))
	end
	for _, key in MS do
		row(key, "%8.2f")
	end
	for _, key in COUNTS do
		row(key, "%8.0f")
	end
	return table.concat(lines, "\n")
end

return Measure
