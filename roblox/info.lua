-- ringkas isi folder UJI
for _, m in ipairs(workspace.UJI:GetChildren()) do
	local bb, s = m:GetBoundingBox()
	local kw = {}
	for _, d in ipairs(m:GetDescendants()) do
		if d:IsA("Model") or d:IsA("BasePart") then
			local n = d.Name:lower()
			for _, k in ipairs({"locker","mirror","sink","toilet","door","desk","chair","board","shelf","book","table","swing","slide","bench","tree","npc","humanoid"}) do
				if n:find(k) then kw[k] = (kw[k] or 0) + 1 end
			end
		end
		if d:IsA("Humanoid") then kw.HUM = (kw.HUM or 0) + 1 end
	end
	local t = {} for k, v in pairs(kw) do table.insert(t, k .. "=" .. v) end
	print(m.Name, ("c=%d,%d,%d s=%d,%d,%d"):format(bb.X, bb.Y, bb.Z, s.X, s.Y, s.Z), table.concat(t, " "))
end
