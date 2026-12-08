-- ShotList uji: kalimat 1-3 "Aku bisa menjadi tak terlihat"
local V = Vector3.new
local function hadap(p, t) return CFrame.lookAt(p, V(t.X, p.Y, t.Z)) end
local bx = 300
local S = { jeda_awal = 5 }
local function add(t) table.insert(S, t) end
-- K1 ~4.6 dtk
add{ durasi = 1.6, dari = V(70,70,150), ke = V(0,18,0), dari2 = V(35,38,95) }
add{ durasi = 1.6, dari = V(0,5.6,37), ke = V(0,4.9,30), dari2 = V(0,5.3,34.5), fov = 40,
	aktor = { ORNA = { cf = hadap(V(0,3.4,30), V(0,3.4,40)), anim = "idle", transparan = {0, 0.55} } } }
add{ durasi = 1.4, dari = V(2,2.6,23.5), ke = V(0,5.2,30), fov = 50,
	aktor = { ORNA = { cf = hadap(V(0,3.4,30), V(0,3.4,0)), anim = "idle", transparan = {0.55} } } }
-- K2 ~5.4 dtk
add{ durasi = 1.6, dari = V(bx,12,58), ke = V(bx,4,-40), dari2 = V(bx,8,32),
	aktor = { ORNA = { cf = hadap(V(bx,4,14), V(bx,4,-50)), anim = "jalan", gerak = hadap(V(bx,4,4), V(bx,4,-50)), transparan = {0} } } }
add{ durasi = 1.6, dari = V(bx+7,6,-79), ke = V(bx,5,-86), dari2 = V(bx+5,6,-81.5),
	aktor = { ORNA = { cf = hadap(V(bx,4,-84), V(bx,4,-95)), anim = "idle", transparan = {0} } } }
add{ durasi = 2.2, dari = V(bx+1.6,6.6,-79.5), ke = V(bx,6,-89.3), dari2 = V(bx+1.2,6.4,-81.5), fov = 42,
	aktor = { ORNA = { cf = hadap(V(bx,4,-84), V(bx,4,-95)), anim = "idle", transparan = {0, 1} } } }
-- K3 ~5 dtk
add{ durasi = 1.4, dari = V(bx,6.5,-81), ke = V(bx,6.5,-89.3), fov = 38,
	aktor = { ORNA = { cf = hadap(V(bx,4,-84), V(bx,4,-95)), anim = "idle", transparan = {1} } } }
add{ durasi = 1.6, dari = V(bx+2.2,2.4,-80.5), ke = V(bx,5,-84), dari2 = V(bx+1.6,2.8,-81.2), fov = 55,
	aktor = { ORNA = { cf = hadap(V(bx,4,-84), V(bx+3,4,-80)), anim = "sorak", transparan = {0.5} } } }
add{ durasi = 2.0, dari = V(bx,7,6), ke = V(bx,4,-30), dari2 = V(bx,6,-6),
	aktor = { ORNA = { cf = hadap(V(bx,4,-45), V(bx,4,10)), anim = "lari", gerak = hadap(V(bx,4,-14), V(bx,4,10)), transparan = {0.5} } } }
return S
