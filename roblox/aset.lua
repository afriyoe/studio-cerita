-- Studio Cerita: helper aset Creator Store (model gratis) + kamera pratinjau
local IS = game:GetService("InsertService")

-- cari model gratis: _G.cari("school building", 12)
_G.cari = function(q, n)
	local ok, r = pcall(function() return IS:GetFreeModels(q, 0) end)
	if not ok then warn("cari gagal", r) return {} end
	local out = {}
	for i, a in ipairs(r[1].Results) do
		if i > (n or 12) then break end
		print(("[%d] %d  %s  (%s)"):format(i, a.AssetId, a.Name, a.CreatorName))
		table.insert(out, a.AssetId)
	end
	return out
end

-- pasang model gratis dengan aman: semua script dibuang (model gratis bisa berisi backdoor)
_G.pasang = function(id, cf, parent, nama, ukuran)
	local ok, objs = pcall(function() return game:GetObjects("rbxassetid://" .. id) end)
	if not ok or not objs or not objs[1] then warn("gagal pasang", id, objs) return nil end
	local m = objs[1]
	if not m:IsA("Model") then local w = Instance.new("Model") for _, o in ipairs(objs) do o.Parent = w end m = w end
	for _, d in ipairs(m:GetDescendants()) do
		if d:IsA("LuaSourceContainer") or d:IsA("Sound") then d:Destroy() end
	end
	for _, d in ipairs(m:GetDescendants()) do if d:IsA("BasePart") then d.Anchored = true end end
	m.Name = nama or ("Aset_" .. id)
	if ukuran then
		local _, size = m:GetBoundingBox()
		local s = ukuran / math.max(size.X, size.Z)
		if math.abs(s - 1) > 0.05 then m:ScaleTo(s) end
	end
	m.Parent = parent or workspace
	if cf then
		local bb, size = m:GetBoundingBox()
		-- taruh dasar model di cf (alas menempel tanah)
		m:PivotTo(cf * CFrame.new(0, size.Y / 2, 0) * (bb:Inverse() * m:GetPivot()))
	end
	print("terpasang", id, m.Name)
	return m
end

-- kamera pratinjau di mode edit
_G.lihat = function(dari, ke)
	workspace.CurrentCamera.CFrame = CFrame.lookAt(dari, ke)
end
print("aset.lua siap: _G.cari, _G.pasang, _G.lihat")
