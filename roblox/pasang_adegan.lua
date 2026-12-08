-- Pasang sistem adegan ke place: aktor (avatar), ShotList, LocalScript sutradara. Pakai: _G.SHOT="uji_tak_terlihat" _G.jalan("pasang_adegan")
local H = game:GetService("HttpService")
local RS = game:GetService("ReplicatedStorage")
local Players = game:GetService("Players")
local function ambil(n) return H:GetAsync("https://api.github.com/repos/afriyoe/studio-cerita/contents/roblox/" .. n .. "?t=" .. os.time(), true, { Accept = "application/vnd.github.raw" }) end

local F = RS:FindFirstChild("CERITA") or Instance.new("Folder", RS) F.Name = "CERITA"
local AK = F:FindFirstChild("Aktor") or Instance.new("Folder", F) AK.Name = "Aktor"

-- aktor dari username Roblox (nama tokoh => username)
local daftar = _G.AKTOR or { ORNA = "afriyeo" }
for tokoh, user in pairs(daftar) do
	if not AK:FindFirstChild(tokoh) then
		local id = Players:GetUserIdFromNameAsync(user)
		local d = Players:GetHumanoidDescriptionFromUserId(id)
		local m = Players:CreateHumanoidModelFromDescription(d, Enum.HumanoidRigType.R15)
		m.Name = tokoh
		local h = m:FindFirstChildOfClass("Humanoid") h.DisplayName = "" h.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
		for _, d2 in ipairs(m:GetDescendants()) do if d2:IsA("LuaSourceContainer") then d2:Destroy() end end
		m.Parent = AK
		print("aktor", tokoh, "<-", user)
	end
end

local sl = F:FindFirstChild("ShotList") or Instance.new("ModuleScript", F) sl.Name = "ShotList"
sl.Source = ambil("shot/" .. (_G.SHOT or "uji_tak_terlihat") .. ".lua")

local SPS = game:GetService("StarterPlayer"):FindFirstChildOfClass("StarterPlayerScripts")
local ls = SPS:FindFirstChild("Sutradara") or Instance.new("LocalScript", SPS) ls.Name = "Sutradara"
ls.Source = ambil("sutradara.lua")
Players.CharacterAutoLoads = false
for _, n in ipairs({ "UJI" }) do local x = workspace:FindFirstChild(n) if x then x:Destroy() end end
print("adegan terpasang:", _G.SHOT or "uji_tak_terlihat", "— tekan Play (F5)")
