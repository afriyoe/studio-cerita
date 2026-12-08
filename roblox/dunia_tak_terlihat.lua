-- Studio Cerita: dunia untuk "Aku bisa menjadi tak terlihat" (dibangun dari kode, tanpa aset luar)
local WS = workspace
local old = WS:FindFirstChild("DUNIA") if old then old:Destroy() end
local D = Instance.new("Folder") D.Name = "DUNIA" D.Parent = WS

local function P(par, name, size, cf, color, mat, extra)
	local p = Instance.new("Part")
	p.Name = name p.Size = size p.CFrame = cf p.Anchored = true
	p.Color = color or Color3.fromRGB(200,200,200)
	p.Material = mat or Enum.Material.SmoothPlastic
	p.TopSurface = Enum.SurfaceType.Smooth p.BottomSurface = Enum.SurfaceType.Smooth
	for k,v in pairs(extra or {}) do p[k] = v end
	p.Parent = par
	return p
end
local function F(name) local f = Instance.new("Folder") f.Name = name f.Parent = D return f end
local C = Color3.fromRGB
local V, CF = Vector3.new, CFrame.new

-- tanah & langit
P(D, "Rumput", V(1200,1,1200), CF(0,-0.5,0), C(96,170,82), Enum.Material.Grass)
local L = game:GetService("Lighting")
L.ClockTime = 9.5 L.Brightness = 3 L.GlobalShadows = true L.OutdoorAmbient = C(150,150,160)
L.EnvironmentDiffuseScale = 1 L.EnvironmentSpecularScale = 1
local FX = {}
for _,n in ipairs({"Atmosphere","BloomEffect","ColorCorrectionEffect","SunRaysEffect","DepthOfFieldEffect"}) do
	local e = L:FindFirstChildOfClass(n) or Instance.new(n) e.Parent = L FX[n] = e
end
FX.Atmosphere.Density = 0.3 FX.Atmosphere.Haze = 1.2 FX.Atmosphere.Color = C(199,220,255)
FX.BloomEffect.Intensity = 0.6 FX.BloomEffect.Size = 30 FX.BloomEffect.Threshold = 1.6
FX.ColorCorrectionEffect.Saturation = 0.25 FX.ColorCorrectionEffect.Contrast = 0.12
FX.SunRaysEffect.Intensity = 0.05
FX.DepthOfFieldEffect.Enabled = false

-- ===== A. SEKOLAH (luar + halaman) =====
local A = F("A_Sekolah")
P(A, "Halaman", V(160,0.4,90), CF(0,0.2,40), C(190,190,185), Enum.Material.Concrete)
P(A, "Gedung", V(140,46,40), CF(0,23,-10), C(236,214,170), Enum.Material.SmoothPlastic)
P(A, "AtapGedung", V(144,2,44), CF(0,47,-10), C(120,70,60))
for row=0,2 do for i=-6,6 do
	P(A, "Jendela", V(7,7,0.6), CF(i*10, 10+row*13, 10.2), C(140,200,240), Enum.Material.Glass, {Transparency=0.15})
end end
P(A, "Pintu", V(14,16,0.8), CF(0,8,10.3), C(110,70,45), Enum.Material.Wood)
P(A, "PapanNamaKosong", V(40,6,1), CF(0,40,10.6), C(30,80,140))
P(A, "TiangBendera", V(1,40,1), CF(55,20,40), C(220,220,220), Enum.Material.Metal)
P(A, "BenderaMerah", V(10,3,0.2), CF(60.5,38.5,40), C(220,30,30), Enum.Material.Fabric)
P(A, "BenderaPutih", V(10,3,0.2), CF(60.5,35.5,40), C(250,250,250), Enum.Material.Fabric)
for i=-3,3 do
	local x = i*22
	P(A, "Batang", V(2,10,2), CF(x,5,80), C(110,75,45), Enum.Material.Wood)
	P(A, "Daun", V(12,10,12), CF(x,14,80), C(70,160,70), Enum.Material.Grass)
	P(A, "Bangku", V(8,1,3), CF(x+8,2,70), C(150,100,60), Enum.Material.Wood)
end
P(A, "Jalan", V(400,0.3,30), CF(0,0.15,110), C(60,60,65), Enum.Material.Asphalt)
P(A, "Gerbang", V(40,12,2), CF(0,6,86), C(60,60,70), Enum.Material.Metal, {Transparency=0.4})

-- ===== B. LORONG & KAMAR MANDI (dalam) di x=300 =====
local B = F("B_LorongKamarMandi")
local bx = 300
P(B, "LantaiLorong", V(20,1,120), CF(bx,0.5,0), C(220,220,215), Enum.Material.Marble)
P(B, "DindingKiri", V(1,16,120), CF(bx-10,8,0), C(240,230,200))
P(B, "DindingKanan", V(1,16,120), CF(bx+10,8,0), C(240,230,200))
P(B, "PlafonLorong", V(20,1,120), CF(bx,16.5,0), C(250,250,250))
for i=-5,5 do
	P(B, "Loker", V(1.5,8,4), CF(bx-9.2,5,i*10), C(60,110,190), Enum.Material.Metal)
	local lamp = P(B, "Lampu", V(6,0.3,1.5), CF(bx,16,i*10), C(255,255,240), Enum.Material.Neon)
	local pl = Instance.new("PointLight") pl.Range = 18 pl.Brightness = 1.2 pl.Parent = lamp
end
-- kamar mandi di ujung lorong
P(B, "LantaiWC", V(30,1,30), CF(bx,0.5,-75), C(200,230,235), Enum.Material.Marble)
P(B, "DindingWC1", V(30,16,1), CF(bx,8,-90), C(180,220,230), Enum.Material.Marble)
P(B, "DindingWC2", V(1,16,30), CF(bx-15,8,-75), C(180,220,230), Enum.Material.Marble)
P(B, "DindingWC3", V(1,16,30), CF(bx+15,8,-75), C(180,220,230), Enum.Material.Marble)
P(B, "PlafonWC", V(30,1,30), CF(bx,16.5,-75), C(250,250,250))
P(B, "Cermin", V(16,7,0.3), CF(bx,9,-89.3), C(230,240,245), Enum.Material.Glass, {Reflectance=0.6})
P(B, "Wastafel", V(16,1.5,4), CF(bx,4.5,-87.5), C(255,255,255))
local lw = P(B, "LampuWC", V(8,0.3,2), CF(bx,16,-75), C(255,255,245), Enum.Material.Neon)
local plw = Instance.new("PointLight") plw.Range = 25 plw.Brightness = 1.5 plw.Parent = lw

-- ===== C. KELAS di x=420 =====
local K = F("C_Kelas")
local kx = 420
P(K, "LantaiKelas", V(50,1,50), CF(kx,0.5,0), C(170,130,90), Enum.Material.WoodPlanks)
P(K, "DindingDepan", V(50,16,1), CF(kx,8,-25), C(235,225,190))
P(K, "DindingBelakang", V(50,16,1), CF(kx,8,25), C(235,225,190))
P(K, "DindingKiri", V(1,16,50), CF(kx-25,8,0), C(235,225,190))
P(K, "DindingKanan", V(1,16,50), CF(kx+25,8,0), C(235,225,190))
P(K, "Plafon", V(50,1,50), CF(kx,16.5,0), C(250,250,250))
P(K, "PapanTulis", V(30,9,0.5), CF(kx,8,-24.4), C(30,70,50))
P(K, "MejaGuru", V(10,3,4), CF(kx,1.5,-17), C(120,80,50), Enum.Material.Wood)
for r=0,3 do for c=-2,2 do
	P(K, "Meja", V(5,2.5,3), CF(kx+c*8,1.75,-6+r*8), C(200,160,110), Enum.Material.Wood)
	P(K, "Kursi", V(3,1.5,3), CF(kx+c*8,1,-3.5+r*8), C(60,110,180))
end end
for i=-1,1 do P(K, "JendelaKelas", V(0.5,6,10), CF(kx+24.6,9,i*14), C(150,210,250), Enum.Material.Glass, {Transparency=0.3}) end
local lk = P(K, "LampuKelas", V(20,0.3,2), CF(kx,16,0), C(255,255,245), Enum.Material.Neon)
local plk = Instance.new("PointLight") plk.Range = 40 plk.Brightness = 1.3 plk.Parent = lk

-- ===== D. KANTIN di x=540 =====
local KT = F("D_Kantin")
local tx = 540
P(KT, "LantaiKantin", V(60,1,50), CF(tx,0.5,0), C(230,200,150), Enum.Material.Slate)
P(KT, "DindingKantin", V(60,16,1), CF(tx,8,-25), C(250,200,120))
P(KT, "Konter", V(30,4,4), CF(tx,2,-20), C(200,80,60))
for i=-2,2 do
	P(KT, "MejaPanjang", V(20,2.5,5), CF(tx+(i%2==0 and -12 or 12),1.75,i*8), C(240,240,240))
end
P(KT, "RotiBram", V(2,1,1.5), CF(tx-12,3.5,0), C(230,170,90))
P(KT, "SusuBram", V(0.8,1.6,0.8), CF(tx-10.5,3.8,0), C(250,250,255))
local lt = P(KT, "LampuKantin", V(20,0.3,2), CF(tx,15,0), C(255,245,220), Enum.Material.Neon)
local plt = Instance.new("PointLight") plt.Range = 40 plt.Brightness = 1.2 plt.Parent = lt

-- ===== E. PERPUSTAKAAN + LORONG RAHASIA di x=660 =====
local E = F("E_Perpustakaan")
local ex = 660
P(E, "LantaiPerpus", V(60,1,60), CF(ex,0.5,0), C(120,80,55), Enum.Material.WoodPlanks)
P(E, "Plafon", V(60,1,60), CF(ex,20.5,0), C(90,60,40), Enum.Material.Wood)
for _,d in ipairs({{V(60,20,1),CF(ex,10,-30)},{V(60,20,1),CF(ex,10,30)},{V(1,20,60),CF(ex-30,10,0)},{V(1,20,60),CF(ex+30,10,0)}}) do
	P(E, "Dinding", d[1], d[2], C(150,110,80), Enum.Material.Wood)
end
local bookCols = {C(200,50,50),C(50,90,180),C(60,150,80),C(220,180,50),C(130,60,150)}
for r=-2,2 do
	local z = r*10
	P(E, "Rak", V(26,16,2), CF(ex-5,8,z), C(100,65,40), Enum.Material.Wood)
	for s=0,3 do for b=0,11 do
		P(E, "Buku", V(1.4,2.6,1.6), CF(ex-17+b*2.1,2.5+s*3.8,z+1.6), bookCols[(b+s+r)%5+1])
	end end
end
-- lorong rahasia di belakang rak paling belakang
P(E, "LorongRahasia", V(8,10,40), CF(ex+22,5,-10), C(70,60,55), Enum.Material.Brick, {Transparency=0})
P(E, "LantaiRahasia", V(8,1,40), CF(ex+22,0.6,-10), C(60,50,45), Enum.Material.Cobblestone)
local obor = P(E, "LenteraRahasia", V(1,1,1), CF(ex+19,7,-20), C(255,170,60), Enum.Material.Neon)
local plo = Instance.new("PointLight") plo.Color = C(255,170,80) plo.Range = 16 plo.Brightness = 2 plo.Parent = obor
local lp = P(E, "LampuPerpus", V(4,1,4), CF(ex,19.5,0), C(255,220,170), Enum.Material.Neon)
local plp = Instance.new("PointLight") plp.Color = C(255,210,160) plp.Range = 45 plp.Brightness = 1 plp.Parent = lp

-- ===== F. ATAP GEDUNG di atas gedung sekolah (y=48) =====
local AT = F("F_Atap")
P(AT, "LantaiAtap", V(140,1,40), CF(0,48.5,-10), C(170,170,175), Enum.Material.Concrete)
for _,s in ipairs({{V(140,4,1),CF(0,51,10)},{V(140,4,1),CF(0,51,-30)},{V(1,4,40),CF(-70,51,-10)},{V(1,4,40),CF(70,51,-10)}}) do
	P(AT, "Pagar", s[1], s[2], C(200,200,205), Enum.Material.Metal)
end
P(AT, "TangkiAir", V(10,12,10), CF(50,55,-20), C(90,140,200), Enum.Material.Metal)
P(AT, "PintuAtap", V(10,12,10), CF(-50,55,-20), C(210,200,180))

-- ===== G. TAMAN BERMAIN LAMA di x=-300 =====
local G = F("G_TamanLama")
local gx = -300
P(G, "TanahTaman", V(120,0.4,120), CF(gx,0.2,0), C(170,140,100), Enum.Material.Ground)
P(G, "Ayunan_Rangka", V(1,14,20), CF(gx-10,7,0), C(180,60,50), Enum.Material.Metal)
P(G, "Ayunan_Rangka2", V(1,14,20), CF(gx+10,7,0), C(180,60,50), Enum.Material.Metal)
P(G, "Ayunan_Atas", V(21,1,1), CF(gx,14,0), C(180,60,50), Enum.Material.Metal)
for i=-1,1,2 do
	P(G, "Tali", V(0.2,9,0.2), CF(gx+i*4,9.5,0), C(80,80,80))
	P(G, "Dudukan", V(3,0.4,1.5), CF(gx+i*4,5,0), C(60,120,200))
end
P(G, "Perosotan", V(4,1,18), CF(gx+25,5,10)*CFrame.Angles(math.rad(25),0,0), C(240,200,40))
P(G, "TanggaPerosotan", V(4,10,1), CF(gx+25,5,19), C(200,60,60), Enum.Material.Metal)
P(G, "BakPasir", V(16,1,16), CF(gx-25,0.6,15), C(230,210,150), Enum.Material.Sand)
P(G, "BangkuTua", V(10,1,3), CF(gx,2,-20), C(120,90,60), Enum.Material.Wood)
for i=1,8 do
	local a = i/8*math.pi*2
	P(G, "PohonBatang", V(2.5,14,2.5), CF(gx+math.cos(a)*50,7,math.sin(a)*50), C(100,70,45), Enum.Material.Wood)
	P(G, "PohonDaun", V(16,12,16), CF(gx+math.cos(a)*50,18,math.sin(a)*50), C(200,120,60), Enum.Material.Grass)
end

-- ===== properti cerita =====
local PR = F("Properti")
P(PR, "BukuHarianBiru", V(2,0.4,2.8), CF(gx,2.7,-20), C(40,80,170), Enum.Material.Fabric)
P(PR, "FotoLama", V(1.6,0.05,1.2), CF(gx+1.6,2.55,-19.5), C(220,200,160))

print("DUNIA selesai:", #D:GetDescendants(), "objek")
