--!strict
-- WorldClock: one time of day for every player, without sending it every frame.
-- The server writes one attribute on Workspace when something changes; everyone works the hour out from it.
-- One text instead of three numbers, so nobody reads a new hour with an old rate.

local WorldClock = {}

-- Server only. minutesPerDay = nil holds the clock still at `clock`.
function WorldClock.set(clock: number, minutesPerDay: number?)
	local rate = if minutesPerDay then 24 / (minutesPerDay * 60) else 0
	workspace:SetAttribute("WorldClock", string.format("%.6f %.6f %.12f", clock % 24, workspace:GetServerTimeNow(), rate))
end

-- Anywhere. nil until the server has set a clock.
function WorldClock.now(): number?
	local text = workspace:GetAttribute("WorldClock") :: string?
	if not text then
		return nil
	end
	local parts = string.split(text, " ")
	local at, epoch, rate = tonumber(parts[1]), tonumber(parts[2]), tonumber(parts[3])
	if not (at and epoch and rate) then
		return nil
	end
	return (at + (workspace:GetServerTimeNow() - epoch) * rate) % 24
end

-- Server only. Lightning a moment from now, so every client has the news before the flash. This is all it takes:
-- a running Director listens for it. Strikes closer than two seconds are dropped; together they would flash too fast.
function WorldClock.strike(delay: number?)
	local at = workspace:GetServerTimeNow() + (delay or 0.6)
	local last = (workspace:GetAttribute("StrikeAt") :: number?) or 0
	if math.abs(at - last) >= 2 then
		workspace:SetAttribute("StrikeAt", at)
	end
end

return WorldClock
