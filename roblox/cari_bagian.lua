-- cetak posisi bagian bernama tertentu di model: _G.BAGIAN={model="Uji2", kata={"mirror","board"}}
local q = _G.BAGIAN local m = workspace.UJI[q.model]
local n = 0
for _, d in ipairs(m:GetDescendants()) do
	local nm = d.Name:lower()
	for _, k in ipairs(q.kata) do
		if nm:find(k) and (d:IsA("BasePart") or d:IsA("Model")) then
			local p = d:IsA("Model") and d:GetPivot().Position or d.Position
			local par = d.Parent and d.Parent.Name or ""
			print(k, d.Name, "<" .. par .. ">", math.floor(p.X), math.floor(p.Y), math.floor(p.Z))
			n += 1 if n > 40 then return end
		end
	end
end
