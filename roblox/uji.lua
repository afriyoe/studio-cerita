-- uji pasang beberapa kandidat aset berjajar (x mulai 2000), lalu cetak ukurannya
local f = workspace:FindFirstChild("UJI") if f then f:Destroy() end
f = Instance.new("Folder") f.Name = "UJI" f.Parent = workspace
local ids = _G.UJI_IDS or {}
for i, id in ipairs(ids) do
	local m = _G.pasang(id, CFrame.new(2000 + (i-1) * 800, 0, 0), f, "Uji" .. i)
	if m then local _, s = m:GetBoundingBox() print("Uji" .. i, id, math.floor(s.X), math.floor(s.Y), math.floor(s.Z)) end
end
_G.ujicam = {}
for i = 1, #ids do local m = f:FindFirstChild("Uji" .. i) if m then local bb, s = m:GetBoundingBox() _G.ujicam[i] = { bb.Position, s } end end
_G.lihatuji = function(i, k) k = k or 1 local c = _G.ujicam[i] if not c then return end local d = math.max(c[2].X, c[2].Z) * k _G.lihat(c[1] + Vector3.new(d * 0.5, d * 0.6, d * 0.7), c[1]) end
