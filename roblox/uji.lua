-- uji pasang beberapa kandidat aset berjajar (x mulai 2000), lalu cetak ukurannya
local f = workspace:FindFirstChild("UJI") if f then f:Destroy() end
f = Instance.new("Folder") f.Name = "UJI" f.Parent = workspace
local ids = _G.UJI_IDS or {}
for i, id in ipairs(ids) do
	local m = _G.pasang(id, CFrame.new(2000 + (i-1) * 400, 0, 0), f, "Uji" .. i)
	if m then local _, s = m:GetBoundingBox() print("Uji" .. i, id, math.floor(s.X), math.floor(s.Y), math.floor(s.Z)) end
end
