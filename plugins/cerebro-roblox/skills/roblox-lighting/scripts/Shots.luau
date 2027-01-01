--!strict
-- Shots: judge light from the same places every time. Edit mode, or the client in a playtest.
--   Shots.save("alley mouth")   remember this camera        Shots.go("alley mouth")   return to it
--   print(Shots.source())       all of them as code to keep in the project's notes
--   Shots.values(true)          greyscale: does the picture still read without colour? Shots.values(false) ends it
--   Shots.flip(lookA, lookB)    each call swaps the look; Shots.done() puts the first light back
-- Edit mode shows every lamp burning; the lamp budget only works in play. So choose in edit mode, judge in play.
-- After Shots.go wait a second or two before a screenshot: Studio draws local lights only once the camera rests.

local RunService = game:GetService("RunService")

local Looks = require(script.Parent.Looks)
local LookIO = require(script.Parent.LookIO)

local Shots = {}

type Shot = { cframe: CFrame, fov: number }

Shots.all = {} :: { [string]: Shot }

local GREY = "KitGreyscale"
local before: Looks.Look? = nil
local side = false
local player: { kind: Enum.CameraType, fov: number }? = nil -- the camera as the game had it

function Shots.save(name: string)
	local camera = workspace.CurrentCamera
	Shots.all[name] = { cframe = camera.CFrame, fov = camera.FieldOfView }
end

function Shots.go(name: string)
	local shot = Shots.all[name]
	assert(shot, `no shot called "{name}"`)
	local camera = workspace.CurrentCamera
	if RunService:IsRunning() then
		player = player or { kind = camera.CameraType, fov = camera.FieldOfView }
		camera.CameraType = Enum.CameraType.Scriptable -- Shots.done() gives it back to the player
	end
	camera.CFrame = shot.cframe
	camera.FieldOfView = shot.fov
end

function Shots.source(): string
	local names: { string } = {}
	for name in Shots.all do
		table.insert(names, name)
	end
	table.sort(names)
	local lines = { "Shots.all = {" }
	for _, name in names do
		local shot = Shots.all[name]
		local numbers = {}
		for _, n in { shot.cframe:GetComponents() } do
			table.insert(numbers, string.format("%.7g", n))
		end
		table.insert(lines, `\t["{name}"] = \{ cframe = CFrame.new({table.concat(numbers, ", ")}), fov = {shot.fov} \},`)
	end
	table.insert(lines, "}")
	return table.concat(lines, "\n")
end

function Shots.values(on: boolean)
	local camera = workspace.CurrentCamera
	local old = camera:FindFirstChild(GREY)
	if old then
		old:Destroy()
	end
	if on then
		local grey = Instance.new("ColorCorrectionEffect")
		grey.Name = GREY
		grey.Saturation = -1
		grey.Archivable = false -- never saved with the place
		grey.Parent = camera
	end
end

function Shots.flip(a: Looks.Look, b: Looks.Look): string
	if not before then
		before = LookIO.capture()
	end
	side = not side
	LookIO.restore(before :: Looks.Look) -- so nothing of A is left in B
	LookIO.apply(if side then a else b)
	return if side then "A" else "B"
end

function Shots.done()
	Shots.values(false)
	if player then
		workspace.CurrentCamera.CameraType = player.kind
		workspace.CurrentCamera.FieldOfView = player.fov
		player = nil
	end
	if before then
		LookIO.restore(before)
	end
	before, side = nil, false
end

return Shots
