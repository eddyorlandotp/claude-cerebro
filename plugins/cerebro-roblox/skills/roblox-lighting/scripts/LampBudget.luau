--!strict
-- LampBudget: which lamps are real lights right now. Pure.
-- Lamps already on are kept until another is clearly nearer, so nothing chatters at the edge.

local LampBudget = {}

export type Entry = { id: any, distance: number, on: boolean }
type Scored = { id: any, score: number }

-- keep: 0.85 means a lit lamp counts as 15 % nearer than it is.
function LampBudget.choose(entries: { Entry }, most: number, reach: number, keep: number): { [any]: boolean }
	local near: { Scored } = {}
	for _, e in entries do
		local score = if e.on then e.distance * keep else e.distance
		if score <= reach then
			table.insert(near, { id = e.id, score = score })
		end
	end
	table.sort(near, function(a: Scored, b: Scored)
		return a.score < b.score
	end)
	local chosen: { [any]: boolean } = {}
	for i = 1, math.min(most, #near) do
		chosen[near[i].id] = true
	end
	return chosen
end

-- Move a fade towards its goal at a steady rate; `seconds` is the time for the full way.
function LampBudget.fade(now: number, goal: number, dt: number, seconds: number): number
	local step = dt / math.max(seconds, 1e-3)
	return if goal > now then math.min(goal, now + step) else math.max(goal, now - step)
end

return LampBudget
