-- Studio Cerita: SUTRADARA (LocalScript yang dipasang ke StarterPlayerScripts oleh pasang_adegan.lua)
-- Menjalankan daftar shot saat Play: kamera bergerak, aktor beraksi. Kamera diputar 90° (video vertikal).
local RS = game:GetService("ReplicatedStorage")
local TS = game:GetService("TweenService")
local RunS = game:GetService("RunService")
local SG = game:GetService("StarterGui")
local Players = game:GetService("Players")
local cam = workspace.CurrentCamera

pcall(function() SG:SetCoreGuiEnabled(Enum.CoreGuiType.All, false) end)
task.spawn(function() for _ = 1, 20 do pcall(function() SG:SetCore("TopbarEnabled", false) end) task.wait(0.2) end end)
pcall(function() Players.LocalPlayer.PlayerGui:ClearAllChildren() end)

local FOLDER = RS:WaitForChild("CERITA")
local SHOTS = require(FOLDER:WaitForChild("ShotList"))
local AKTOR = {}
local ANIM = {
	idle = "rbxassetid://507766388", jalan = "rbxassetid://507777826", lari = "rbxassetid://507767714",
	lambai = "rbxassetid://507770239", tunjuk = "rbxassetid://507770453", sorak = "rbxassetid://507770677",
	tawa = "rbxassetid://507770818", lompat = "rbxassetid://507765000", duduk = "rbxassetid://2506281703",
}

local function aktor(nama)
	if AKTOR[nama] then return AKTOR[nama] end
	local src = FOLDER.Aktor:FindFirstChild(nama)
	local m = src:Clone()
	m.Parent = workspace
	local h = m:FindFirstChildOfClass("Humanoid")
	h.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
	h.NameDisplayDistance = 0 h.HealthDisplayDistance = 0
	for _, p in ipairs(m:GetDescendants()) do if p:IsA("BasePart") then p.Anchored = false end end
	m.HumanoidRootPart.Anchored = true
	local an = h:FindFirstChildOfClass("Animator") or Instance.new("Animator", h)
	AKTOR[nama] = { m = m, h = h, an = an, track = nil }
	return AKTOR[nama]
end

local function main(a, nama)
	if a.track then a.track:Stop(0.2) end
	local an = Instance.new("Animation") an.AnimationId = ANIM[nama] or nama
	a.track = a.an:LoadAnimation(an) a.track.Looped = true a.track:Play(0.2)
end

local function transparan(a, nilai, durasi)
	for _, p in ipairs(a.m:GetDescendants()) do
		if (p:IsA("BasePart") and p.Name ~= "HumanoidRootPart") or p:IsA("Decal") then
			TS:Create(p, TweenInfo.new(durasi or 0.01), { Transparency = nilai }):Play()
		end
	end
end

local ROLL = CFrame.Angles(0, 0, math.rad(90)) -- layar Studio mendatar → hasil rekaman diputar jadi 9:16
local function kameraDari(s)
	return CFrame.lookAt(s.dari, s.ke) * ROLL
end

-- hitung mundur supaya sempat mulai merekam
cam.CameraType = Enum.CameraType.Scriptable
cam.CFrame = CFrame.new(0, 2000, 0) * CFrame.Angles(-math.pi / 2, 0, 0)
local ui = Instance.new("ScreenGui") ui.IgnoreGuiInset = true ui.Parent = Players.LocalPlayer:WaitForChild("PlayerGui")
local bg = Instance.new("Frame", ui) bg.Size = UDim2.fromScale(1, 1) bg.BackgroundColor3 = Color3.new(0, 0, 0)
task.wait(SHOTS.jeda_awal or 5)
ui:Destroy()

for i, s in ipairs(SHOTS) do
	-- aktor: posisi, animasi, transparansi
	for nama, st in pairs(s.aktor or {}) do
		local a = aktor(nama)
		if st.cf then a.m:PivotTo(st.cf) end
		if st.anim then main(a, st.anim) end
		if st.transparan then transparan(a, st.transparan[1], 0.01) if st.transparan[2] then transparan(a, st.transparan[2], s.durasi) end end
		if st.gerak then TS:Create(a.m.HumanoidRootPart, TweenInfo.new(s.durasi, Enum.EasingStyle.Linear), { CFrame = st.gerak }):Play() end
	end
	for nama, a in pairs(AKTOR) do a.m.Parent = (s.aktor and s.aktor[nama]) and workspace or nil end
	if s.lighting then for k, v in pairs(s.lighting) do game.Lighting[k] = v end end
	cam.FieldOfView = s.fov or 45
	cam.CFrame = kameraDari(s)
	if s.dari2 then
		local akhir = CFrame.lookAt(s.dari2, s.ke2 or s.ke) * ROLL
		TS:Create(cam, TweenInfo.new(s.durasi, Enum.EasingStyle.Sine, Enum.EasingDirection.InOut), { CFrame = akhir }):Play()
	end
	if s.fov2 then TS:Create(cam, TweenInfo.new(s.durasi), { FieldOfView = s.fov2 }):Play() end
	task.wait(s.durasi)
end
-- selesai: layar hitam
local ui2 = Instance.new("ScreenGui", Players.LocalPlayer.PlayerGui) ui2.IgnoreGuiInset = true
local bg2 = Instance.new("Frame", ui2) bg2.Size = UDim2.fromScale(1, 1) bg2.BackgroundColor3 = Color3.new(0, 0, 0)
