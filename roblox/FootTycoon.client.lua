local Players = game:GetService("Players")

local FIRST_NAMES = {"Lucas", "Hugo", "Thomas", "Nathan", "Adrien", "Mathis", "Enzo", "Louis", "Gabriel", "Raphael", "Martin", "Antoine", "Julien", "Maxime", "Victor", "Alexandre", "Damien", "Steve", "Ibrahim", "Moussa", "Yann", "Noah", "Elian", "Rayan", "Sofiane", "Karim", "Ousmane", "Mario", "Luca", "Marco", "Andrea", "Pablo", "Diego", "Luka", "Mateo", "Nikola", "Emil", "Jules", "Paul", "Remi"}
local LAST_NAMES = {"Martin", "Bernard", "Dubois", "Thomas", "Robert", "Richard", "Petit", "Durand", "Leroy", "Moreau", "Simon", "Laurent", "Lefebvre", "Michel", "Garcia", "Roux", "David", "Bertrand", "Morel", "Fournier", "Girard", "Bonnet", "Dupont", "Lambert", "Fontaine", "Rousseau", "Vincent", "Muller", "Lefort", "Chevalier", "Silva", "Santos", "Costa", "Pereira", "Rossi", "Ferrari", "Esposito", "Bianchi", "Petrov", "Popov", "Ivanov", "Okafor", "Diallo", "Traore", "Mensah", "Lopez", "Hernandez", "Nguyen"}
local AI_NAMES = {"Olympique Port", "RC Foret", "SC Atlas", "US Liberte", "FC Ocean", "AS Cite", "RC Rochers", "US Etoile", "FC Val d'Or", "SC Avenir", "AS Horizon", "US Riviera"}
local CLUB_TEMPLATES = {
	{key = "vallee", name = "AS Vallee", stadium = "Stade des Oliviers", strength = 68, money = 800000, objective = 4, reputation = 3, blurb = "Effectif solide mais caisse reduite."},
	{key = "riviere", name = "FC Riviere", stadium = "Stade Municipal", strength = 62, money = 1200000, objective = 6, reputation = 2, blurb = "Club equilibre avec un budget confortable."},
	{key = "montagne", name = "US Montagne", stadium = "Stade des Pins", strength = 56, money = 1600000, objective = 8, reputation = 1, blurb = "Effectif jeune et president patient."},
}
local FORMATIONS = {
	["4-4-2"] = {"GK", "DEF", "DEF", "DEF", "DEF", "MID", "MID", "MID", "MID", "ATT", "ATT"},
	["4-3-3"] = {"GK", "DEF", "DEF", "DEF", "DEF", "MID", "MID", "MID", "ATT", "ATT", "ATT"},
	["3-5-2"] = {"GK", "DEF", "DEF", "DEF", "MID", "MID", "MID", "MID", "MID", "ATT", "ATT"},
	["5-4-1"] = {"GK", "DEF", "DEF", "DEF", "DEF", "DEF", "MID", "MID", "MID", "MID", "ATT"},
}
local FORMATION_OPTS = {{"4-4-2", "4-4-2"}, {"4-3-3", "4-3-3"}, {"3-5-2", "3-5-2"}, {"5-4-1", "5-4-1"}}
local POS_LABEL = {GK = "Gardien", DEF = "Défenseur", MID = "Milieu", ATT = "Attaquant"}
local MENTALITY_OPTS = {{"defensive", "Prudent"}, {"balanced", "Équilibré"}, {"attacking", "Offensif"}}
local PRESSING_OPTS = {{"low", "Bas"}, {"normal", "Normal"}, {"high", "Haut"}}
local TEMPO_OPTS = {{"slow", "Lent"}, {"normal", "Normal"}, {"fast", "Rapide"}}
local FOCUS_OPTS = {{"center", "Par le milieu"}, {"wings", "Par les ailes"}, {"counter", "En contre"}}
local TRAIN_OPTS = {{"attack", "Attaque"}, {"defense", "Défense"}, {"midfield", "Milieu"}, {"physical", "Physique"}, {"cohesion", "Cohésion"}}
local INTENSITY_OPTS = {{"light", "Légère"}, {"normal", "Normale"}, {"intense", "Intense"}}
local ATTR_OPTS = {{"attack", "Attaque"}, {"midfield", "Milieu"}, {"defense", "Défense"}, {"physical", "Physique"}, {"goalkeeping", "Gardien"}}
local STAFF_ROLES = {attack = "Coach attaquants", defense = "Coach défenseurs", midfield = "Coach milieux", fitness = "Préparateur physique", doctor = "Médecin", scout = "Recruteur"}
local STAFF_ROLE_KEYS = {"attack", "defense", "midfield", "fitness", "doctor", "scout"}
local FACILITY_INFO = {
	stadium = {label = "Stade", description = "Revenus des matchs à domicile et avantage du public."},
	training = {label = "Centre d'entraînement", description = "Progression plus rapide à l'entraînement."},
	medical = {label = "Centre médical", description = "Récupération plus rapide et moins de blessés."},
	youth = {label = "Centre de formation", description = "Des jeunes talents peuvent rejoindre l'équipe."},
}
local FACILITY_KEYS = {"stadium", "training", "medical", "youth"}
local POSITION_WEIGHTS = {
	GK = {attack = 0.05, defense = 0.55, midfield = 0.1, physical = 0.3},
	DEF = {attack = 0.1, defense = 0.55, midfield = 0.15, physical = 0.2},
	MID = {attack = 0.25, defense = 0.15, midfield = 0.55, physical = 0.05},
	ATT = {attack = 0.6, defense = 0.05, midfield = 0.25, physical = 0.1},
}

local function createPlayerGUI(player)
	local playerGui = player:WaitForChild("PlayerGui")
	local old = playerGui:FindFirstChild("FootTycoonRoblox")
	if old then
		old:Destroy()
	end

	local gui = Instance.new("ScreenGui")
	gui.Name = "FootTycoonRoblox"
	gui.ResetOnSpawn = false
	gui.Parent = playerGui

	local state = nil
	local screenName = "welcome"
	local notice = ""
	local selectedPlayer = nil
	local draft = {template = nil, formation = "4-4-2", mentality = "balanced", coachName = ""}
	local liveMatch = nil
	local matchPlaying = false
	local matchSpeed = 1
	local matchGen = 0
	local resumeAfterTalk = false
	local subOut = nil
	local subIn = nil
	local swapOut = nil
	local trainingPlayerIndex = 1
	local trainingAttribute = "attack"
	local playerCounter = 0
	local rowOrder = 0
	local refresh
	local startMatchLoop
	local renderWelcome, renderNewClub, renderNewTactic, renderDashboard, renderSquad, renderMarket
	local renderTactic, renderTraining, renderFacilities, renderStaff, renderDiscussions, renderCalendar, renderMatch, renderSeasonEnd

	local ACCENT = Color3.fromRGB(52, 211, 153)
	local ACCENT_DARK = Color3.fromRGB(5, 150, 105)
	local TEXT = Color3.fromRGB(234, 242, 251)
	local MUTED = Color3.fromRGB(143, 168, 196)
	local CARD = Color3.fromRGB(20, 37, 60)
	local CARD_HOVER = Color3.fromRGB(26, 48, 80)
	local DANGER = Color3.fromRGB(251, 113, 133)
	local WARNING = Color3.fromRGB(251, 191, 36)

	local function corner(instance, radius)
		local c = Instance.new("UICorner")
		c.CornerRadius = UDim.new(0, radius)
		c.Parent = instance
	end

	local root = Instance.new("Frame")
	root.Size = UDim2.new(1, -24, 1, -24)
	root.Position = UDim2.fromOffset(12, 12)
	root.BackgroundColor3 = Color3.fromRGB(11, 18, 32)
	root.BorderSize = 0
	root.Parent = gui
	corner(root, 14)

	local top = Instance.new("Frame")
	top.Size = UDim2.new(1, 0, 0, 56)
	top.BackgroundColor3 = Color3.fromRGB(16, 28, 48)
	top.BorderSize = 0
	top.Parent = root

	local clubLabel = Instance.new("TextLabel")
	clubLabel.Size = UDim2.new(0.45, -10, 1, 0)
	clubLabel.Position = UDim2.fromOffset(14, 0)
	clubLabel.BackgroundTransparency = 1
	clubLabel.Text = "Foot Tycoon"
	clubLabel.TextColor3 = ACCENT
	clubLabel.TextSize = 20
	clubLabel.Font = Enum.Font.GothamBold
	clubLabel.TextXAlignment = Enum.TextXAlignment.Left
	clubLabel.Parent = top

	local weekLabel = Instance.new("TextLabel")
	weekLabel.Size = UDim2.new(0.3, 0, 1, 0)
	weekLabel.Position = UDim2.new(0.45, 0, 0, 0)
	weekLabel.BackgroundTransparency = 1
	weekLabel.Text = ""
	weekLabel.TextColor3 = MUTED
	weekLabel.TextSize = 14
	weekLabel.Font = Enum.Font.Gotham
	weekLabel.Parent = top

	local moneyLabel = Instance.new("TextLabel")
	moneyLabel.Size = UDim2.new(0.25, -14, 1, 0)
	moneyLabel.Position = UDim2.new(0.75, 0, 0, 0)
	moneyLabel.BackgroundTransparency = 1
	moneyLabel.Text = ""
	moneyLabel.TextColor3 = WARNING
	moneyLabel.TextSize = 16
	moneyLabel.Font = Enum.Font.GothamBold
	moneyLabel.TextXAlignment = Enum.TextXAlignment.Right
	moneyLabel.Parent = top

	local nav = Instance.new("ScrollingFrame")
	nav.Size = UDim2.new(1, -20, 0, 44)
	nav.Position = UDim2.fromOffset(10, 62)
	nav.BackgroundTransparency = 1
	nav.ScrollDirection = Enum.ScrollDirection.X
	nav.Parent = root

	local navLayout = Instance.new("UIListLayout")
	navLayout.FillDirection = Enum.FillDirection.Horizontal
	navLayout.Parent = nav
	navLayout:GetPropertyChangedSignal("AbsoluteContentSize"):Connect(function()
		nav.CanvasSize = UDim2.fromOffset(navLayout.AbsoluteContentSize.X + 10, 0)
	end)

	local content = Instance.new("ScrollingFrame")
	content.Size = UDim2.new(1, -20, 1, -122)
	content.Position = UDim2.fromOffset(10, 112)
	content.BackgroundTransparency = 1
	content.ScrollDirection = Enum.ScrollDirection.Y
	content.Parent = root

	local contentLayout = Instance.new("UIListLayout")
	contentLayout.FillDirection = Enum.FillDirection.Vertical
	contentLayout.SortOrder = Enum.SortOrder.LayoutOrder
	contentLayout.Parent = content
	contentLayout:GetPropertyChangedSignal("AbsoluteContentSize"):Connect(function()
		content.CanvasSize = UDim2.fromOffset(0, contentLayout.AbsoluteContentSize.Y + 20)
	end)

	local navButtons = {}

	local function rand(min, max)
		return math.random(min, max)
	end

	local function choice(t)
		return t[math.random(#t)]
	end

	local function clamp(v, min, max)
		return math.max(min, math.min(max, v))
	end

	local function fmt(n)
		return string.format("%d", math.floor(n)) .. " €"
	end

	local function shuffle(t)
		for i = #t, 2, -1 do
			local j = math.random(i)
			t[i], t[j] = t[j], t[i]
		end
	end

	local function overall(p)
		local a = p.attributes
		if p.position == "GK" then
			return a.goalkeeping * 0.7 + a.physical * 0.15 + a.defense * 0.15
		elseif p.position == "DEF" then
			return a.defense * 0.55 + a.physical * 0.25 + a.midfield * 0.12 + a.attack * 0.08
		elseif p.position == "MID" then
			return a.midfield * 0.5 + a.physical * 0.2 + a.attack * 0.15 + a.defense * 0.15
		end
		return a.attack * 0.55 + a.midfield * 0.2 + a.physical * 0.15 + a.defense * 0.1
	end

	local function refreshPlayer(p)
		local ov = overall(p)
		local base = math.max(ov - 40, 1) ^ 2 * 2000 + 50000
		if p.age <= 21 then
			base = base * 1.3
		elseif p.age <= 23 then
			base = base * 1.15
		elseif p.age >= 31 then
			base = base * 0.8
		end
		p.value = math.floor(base / 10000) * 10000
		p.wage = math.floor((p.value / 1000 + ov * 20) / 50) * 50
	end

	local function newPlayer(targetOverall, position)
		playerCounter = playerCounter + 1
		local base = clamp(targetOverall + rand(-6, 6), 35, 90)
		local function attr(v)
			return clamp(v + rand(-8, 8), 30, 95)
		end
		local p = {
			id = playerCounter,
			firstName = choice(FIRST_NAMES),
			lastName = choice(LAST_NAMES),
			age = rand(18, 32),
			position = position or choice({"GK", "DEF", "DEF", "DEF", "MID", "MID", "MID", "ATT", "ATT"}),
			attributes = {
				attack = attr(base),
				midfield = attr(base),
				defense = attr(base),
				physical = attr(base),
				goalkeeping = attr(base),
			},
			morale = 70,
			fatigue = 0,
			injuryWeeks = 0,
			contractYears = rand(1, 4),
			isCaptain = false,
			lastTalkWeek = 0,
		}
		p.name = p.firstName .. " " .. p.lastName
		if p.position == "GK" then
			p.attributes.goalkeeping = clamp(base + rand(2, 10), 30, 95)
		elseif p.position == "ATT" then
			p.attributes.attack = clamp(base + rand(2, 10), 30, 95)
		elseif p.position == "DEF" then
			p.attributes.defense = clamp(base + rand(2, 10), 30, 95)
		elseif p.position == "MID" then
			p.attributes.midfield = clamp(base + rand(2, 10), 30, 95)
		end
		refreshPlayer(p)
		return p
	end

	local function createSquad(targetOverall)
		local positions = {"GK", "GK", "DEF", "DEF", "DEF", "DEF", "DEF", "DEF", "MID", "MID", "MID", "MID", "MID", "MID", "ATT", "ATT", "ATT", "ATT"}
		local squad = {}
		for i, pos in ipairs(positions) do
			local offset = i <= 11 and rand(-3, 5) or rand(-12, 0)
			table.insert(squad, newPlayer(targetOverall + offset, pos))
		end
		return squad
	end

	local function playerScore(p)
		return overall(p) * (1 - p.fatigue * 0.002) * (1 + (p.morale - 50) * 0.001)
	end

	local function bestLineup(squad, formation)
		local slots = FORMATIONS[formation] or FORMATIONS["4-4-2"]
		local remaining = {}
		for _, p in ipairs(squad) do
			if p.injuryWeeks == 0 then
				table.insert(remaining, p)
			end
		end
		local xi = {}
		for _, slot in ipairs(slots) do
			local best = nil
			for _, p in ipairs(remaining) do
				if p.position == slot and (not best or playerScore(p) > playerScore(best)) then
					best = p
				end
			end
			if not best then
				for _, p in ipairs(remaining) do
					if not best or playerScore(p) > playerScore(best) then
						best = p
					end
				end
			end
			if best then
				table.insert(xi, best)
				for i, p in ipairs(remaining) do
					if p == best then
						table.remove(remaining, i)
						break
					end
				end
			end
		end
		table.sort(remaining, function(a, b)
			return playerScore(a) > playerScore(b)
		end)
		local bench = {}
		for i = 1, math.min(7, #remaining) do
			table.insert(bench, remaining[i])
		end
		return xi, bench
	end

	local function autoLineup()
		local xi, bench = bestLineup(state.squad, state.tactic.formation)
		state.lineup = {xi = xi, bench = bench}
	end

	local function inSquad(p)
		for _, x in ipairs(state.squad) do
			if x == p then
				return true
			end
		end
		return false
	end

	local function ensureLineup()
		if not state.lineup or #state.lineup.xi ~= 11 then
			autoLineup()
			return
		end
		local seen = {}
		for _, p in ipairs(state.lineup.xi) do
			if p.injuryWeeks > 0 or seen[p] or not inSquad(p) then
				autoLineup()
				return
			end
			seen[p] = true
		end
	end

	local function staffStars()
		local stars = {}
		for _, m in ipairs(state.staff) do
			stars[m.role] = math.max(stars[m.role] or 0, m.stars)
		end
		return stars
	end

	local function teamRatings(players, tactic, isHome, extraFatigue, talkBonus)
		local totals = {attack = 0, defense = 0, midfield = 0, physical = 0}
		local weights = {attack = 0, defense = 0, midfield = 0, physical = 0}
		local gk = 50
		for _, p in ipairs(players) do
			local ov = overall(p)
			local extra = extraFatigue and extraFatigue[p.id] or 0
			local fatigue = clamp(p.fatigue + extra, 0, 100)
			local factor = (1 - fatigue * 0.0015) * (1 + (p.morale - 50) * 0.002)
			local defAttr = p.position == "GK" and p.attributes.goalkeeping or p.attributes.defense
			local skill = {
				attack = (p.attributes.attack * 0.75 + ov * 0.25) * factor,
				defense = (defAttr * 0.75 + ov * 0.25) * factor,
				midfield = (p.attributes.midfield * 0.75 + ov * 0.25) * factor,
				physical = p.attributes.physical * factor,
			}
			local w = POSITION_WEIGHTS[p.position] or POSITION_WEIGHTS.MID
			for k in pairs(totals) do
				totals[k] = totals[k] + skill[k] * w[k]
				weights[k] = weights[k] + w[k]
			end
			if p.position == "GK" then
				gk = p.attributes.goalkeeping * factor
			end
		end
		local r = {}
		for k in pairs(totals) do
			r[k] = weights[k] > 0 and totals[k] / weights[k] or 50
		end
		r.gk = gk
		if tactic.mentality == "attacking" then
			r.attack = r.attack * 1.08
			r.defense = r.defense * 0.94
		elseif tactic.mentality == "defensive" then
			r.attack = r.attack * 0.92
			r.defense = r.defense * 1.08
		end
		if tactic.pressing == "high" then
			r.midfield = r.midfield * 1.05
			r.defense = r.defense * 0.97
		elseif tactic.pressing == "low" then
			r.defense = r.defense * 1.03
			r.attack = r.attack * 0.96
		end
		if tactic.tempo == "fast" then
			r.attack = r.attack * 1.03
		elseif tactic.tempo == "slow" then
			r.defense = r.defense * 1.03
		end
		if tactic.focus == "center" then
			r.midfield = r.midfield * 1.04
		elseif tactic.focus == "wings" then
			r.attack = r.attack * 1.03
		elseif tactic.focus == "counter" then
			r.attack = r.attack * 1.05
			r.defense = r.defense * 0.96
		end
		local stars = staffStars()
		r.attack = r.attack * (1 + 0.02 * (stars.attack or 0))
		r.defense = r.defense * (1 + 0.02 * (stars.defense or 0))
		r.midfield = r.midfield * (1 + 0.02 * (stars.midfield or 0))
		if isHome then
			r.attack = r.attack * 1.04
			r.defense = r.defense * 1.04
			r.midfield = r.midfield * 1.04
		end
		if talkBonus and talkBonus > 0 then
			r.attack = r.attack * (1 + talkBonus)
			r.defense = r.defense * (1 + talkBonus)
			r.midfield = r.midfield * (1 + talkBonus)
		end
		return r
	end

	local function tacticMods(t)
		local mods = {chance = 1, fatigue = 1}
		if t.pressing == "high" then
			mods.chance = mods.chance * 1.12
			mods.fatigue = mods.fatigue * 1.3
		elseif t.pressing == "low" then
			mods.chance = mods.chance * 0.9
			mods.fatigue = mods.fatigue * 0.8
		end
		if t.tempo == "fast" then
			mods.chance = mods.chance * 1.12
			mods.fatigue = mods.fatigue * 1.25
		elseif t.tempo == "slow" then
			mods.chance = mods.chance * 0.9
			mods.fatigue = mods.fatigue * 0.85
		end
		if t.focus == "counter" then
			mods.chance = mods.chance * 1.05
		end
		if t.mentality == "attacking" then
			mods.chance = mods.chance * 1.08
			mods.fatigue = mods.fatigue * 1.1
		elseif t.mentality == "defensive" then
			mods.chance = mods.chance * 0.94
			mods.fatigue = mods.fatigue * 0.95
		end
		return mods
	end

	local function roundRobin(ids)
		local arr = {}
		for _, v in ipairs(ids) do
			table.insert(arr, v)
		end
		local rounds = {}
		local n = #arr
		for _ = 1, n - 1 do
			local pairs = {}
			for i = 1, n / 2 do
				table.insert(pairs, {arr[i], arr[n - i + 1]})
			end
			table.insert(rounds, pairs)
			local last = table.remove(arr)
			table.insert(arr, 2, last)
		end
		return rounds
	end

	local function createLeague()
		local names = {}
		for _, n in ipairs(AI_NAMES) do
			table.insert(names, n)
		end
		shuffle(names)
		local teams = {{id = 1, name = state.club.name, isUser = true}}
		for i = 1, 9 do
			local strength = rand(56, 74)
			table.insert(teams, {id = i + 1, name = names[i], strength = strength, squad = createSquad(strength)})
		end
		local ids = {}
		for i = 1, #teams do
			ids[i] = i
		end
		local rounds = roundRobin(ids)
		local fixtures = {}
		local week = 1
		local function addRound(pairs, reverse)
			for _, pair in ipairs(pairs) do
				local a = pair[1]
				local b = pair[2]
				table.insert(fixtures, {
					week = week,
					home = reverse and b or a,
					away = reverse and a or b,
					hs = nil,
					as = nil,
					played = false,
				})
			end
			week = week + 1
		end
		for _, pairs in ipairs(rounds) do
			addRound(pairs, false)
		end
		for _, pairs in ipairs(rounds) do
			addRound(pairs, true)
		end
		state.league = {teams = teams, fixtures = fixtures}
	end

	local function userFixture()
		for _, f in ipairs(state.league.fixtures) do
			if f.week == state.week and (f.home == 1 or f.away == 1) then
				return f
			end
		end
		return nil
	end

	local function opponentFor(f)
		local id = f.home == 1 and f.away or f.home
		return state.league.teams[id]
	end

	local function standings()
		local tableById = {}
		for _, t in ipairs(state.league.teams) do
			tableById[t.id] = {id = t.id, name = t.name, played = 0, won = 0, drawn = 0, lost = 0, gf = 0, ga = 0, points = 0}
		end
		for _, f in ipairs(state.league.fixtures) do
			if f.played then
				local h = tableById[f.home]
				local a = tableById[f.away]
				h.played = h.played + 1
				a.played = a.played + 1
				h.gf = h.gf + f.hs
				h.ga = h.ga + f.as
				a.gf = a.gf + f.as
				a.ga = a.ga + f.hs
				if f.hs > f.as then
					h.won = h.won + 1
					a.lost = a.lost + 1
					h.points = h.points + 3
				elseif f.hs < f.as then
					a.won = a.won + 1
					h.lost = h.lost + 1
					a.points = a.points + 3
				else
					h.drawn = h.drawn + 1
					a.drawn = a.drawn + 1
					h.points = h.points + 1
					a.points = a.points + 1
				end
			end
		end
		local result = {}
		for _, row in pairs(tableById) do
			table.insert(result, row)
		end
		table.sort(result, function(x, y)
			if x.points ~= y.points then
				return x.points > y.points
			end
			return (x.gf - x.ga) > (y.gf - y.ga)
		end)
		return result
	end

	local function wageBill()
		local total = 0
		for _, p in ipairs(state.squad) do
			total = total + p.wage
		end
		return total
	end

	local function staffBill()
		local total = 0
		for _, m in ipairs(state.staff) do
			total = total + m.salary
		end
		return total
	end

	local function upkeep()
		local total = 0
		for _, level in pairs(state.facilities) do
			total = total + level
		end
		return total * 8000
	end

	local function applyWeeklyFinances()
		local sponsor = 60000 + state.club.reputation * 15000
		local total = sponsor - wageBill() - staffBill() - upkeep()
		state.money = state.money + total
		return {sponsor = sponsor, total = total}
	end

	local function squadAverage()
		if #state.squad == 0 then
			return 60
		end
		local total = 0
		for _, p in ipairs(state.squad) do
			total = total + overall(p)
		end
		return total / #state.squad
	end

	local function refreshMarkets()
		local stars = staffStars()
		local scout = stars.scout or 0
		while #state.transferMarket < 6 do
			local p = newPlayer(clamp(squadAverage() + rand(-8, 10) + scout * 2, 40, 85))
			p.askingPrice = math.floor(p.value * (1 - 0.02 * scout) / 10000) * 10000
			table.insert(state.transferMarket, p)
		end
		while #state.staffMarket < 4 do
			local role = choice(STAFF_ROLE_KEYS)
			local starsCount = rand(1, 5)
			table.insert(state.staffMarket, {
				id = "staff_" .. tostring(#state.staffMarket) .. "_" .. tostring(math.random(10000)),
				name = choice(FIRST_NAMES) .. " " .. choice(LAST_NAMES),
				role = role,
				stars = starsCount,
				salary = starsCount * 4000 + rand(0, 3000),
			})
		end
	end

	local function addMessage(from, subject, body)
		table.insert(state.messages, 1, {from = from, subject = subject, body = body, week = state.week, season = state.season, read = false})
	end

	local function newGame(template)
		local squad = createSquad(template.strength)
		state = {
			phase = "playing",
			season = 1,
			week = 1,
			coachName = draft.coachName ~= "" and draft.coachName or "Entraîneur",
			club = {name = template.name, stadium = template.stadium, reputation = template.reputation},
			money = template.money,
			boardConfidence = 70,
			objective = {target = template.objective, label = "Terminer parmi les " .. tostring(template.objective) .. " premiers"},
			tactic = {formation = draft.formation, mentality = draft.mentality, pressing = "normal", tempo = "normal", focus = "center"},
			training = {teamFocus = "cohesion", intensity = "normal"},
			squad = squad,
			staff = {},
			staffMarket = {},
			transferMarket = {},
			offers = {},
			facilities = {stadium = 1, training = 1, medical = 1, youth = 1},
			lineup = nil,
			messages = {},
			trainedWeek = 0,
			presidentWeek = 0,
			lastTraining = nil,
			review = nil,
		}
		ensureLineup()
		createLeague()
		refreshMarkets()
		addMessage("Le président", "Bienvenue au " .. template.name, "Bienvenue " .. state.coachName .. " ! Objectif : " .. state.objective.label .. ". Budget : " .. fmt(template.money) .. ".")
		screenName = "dashboard"
		notice = "Ta partie a commencé !"
	end

	local function applyTraining()
		if state.trainedWeek == state.week then
			notice = "Entraînement déjà effectué cette semaine."
			refresh()
			return
		end
		local intensityFatigue = state.training.intensity == "light" and 6 or state.training.intensity == "intense" and 20 or 12
		local intensityProgress = state.training.intensity == "light" and 0.6 or state.training.intensity == "intense" and 1.4 or 1
		local stars = staffStars()
		local facility = state.facilities.training
		local fatigueGain = intensityFatigue * (1 - 0.05 * (stars.fitness or 0)) * (1 - 0.03 * (state.facilities.medical - 1))
		local report = {progress = 0, injured = {}, messages = {}, fatigueGain = math.floor(fatigueGain * 10) / 10}
		for _, p in ipairs(state.squad) do
			if p.injuryWeeks == 0 then
				p.fatigue = clamp(p.fatigue + fatigueGain, 0, 100)
			end
		end
		local focus = state.training.teamFocus
		for _, p in ipairs(state.squad) do
			if p.injuryWeeks == 0 then
				if focus == "cohesion" then
					p.morale = clamp(p.morale + rand(2, 5), 0, 100)
					report.progress = report.progress + 1
				else
					local attr
					if focus == "physical" then
						attr = "physical"
					elseif focus == "attack" then
						attr = p.position == "DEF" and "defense" or p.position == "GK" and "goalkeeping" or "attack"
					elseif focus == "defense" then
						attr = p.position == "ATT" and "attack" or p.position == "GK" and "goalkeeping" or "defense"
					else
						attr = p.position == "ATT" and "midfield" or p.position == "GK" and "goalkeeping" or "midfield"
					end
					local inc = 1
					if math.random() < 0.4 * intensityProgress * (1 + 0.15 * (facility - 1)) then
						inc = 2
					end
					p.attributes[attr] = clamp(p.attributes[attr] + inc, 30, 99)
					report.progress = report.progress + 1
				end
			end
		end
		if trainingPlayerIndex <= #state.squad then
			local p = state.squad[trainingPlayerIndex]
			if p.injuryWeeks == 0 then
				p.attributes[trainingAttribute] = clamp(p.attributes[trainingAttribute] + rand(1, 3), 30, 99)
				table.insert(report.messages, p.name .. " progresse individuellement.")
			end
		end
		for _, p in ipairs(state.squad) do
			refreshPlayer(p)
		end
		local riskBase = state.training.intensity == "light" and 0.01 or state.training.intensity == "intense" and 0.05 or 0.025
		local risk = riskBase * (1 - 0.12 * (stars.doctor or 0)) * (1 - 0.08 * (state.facilities.medical - 1))
		if math.random() < risk then
			local candidates = {}
			for _, p in ipairs(state.squad) do
				if p.injuryWeeks == 0 then
					table.insert(candidates, p)
				end
			end
			if #candidates > 0 then
				local p = choice(candidates)
				p.injuryWeeks = rand(1, 3)
				table.insert(report.injured, p.name)
			end
		end
		state.trainedWeek = state.week
		state.lastTraining = {week = state.week, report = report}
		autoLineup()
		notice = "Séance d'entraînement terminée."
		refresh()
	end

	local function weeklyRecovery()
		local stars = staffStars()
		for _, p in ipairs(state.squad) do
			p.fatigue = clamp(p.fatigue - (25 + 5 * state.facilities.medical + 3 * (stars.fitness or 0)), 0, 100)
			if p.injuryWeeks > 0 then
				p.injuryWeeks = p.injuryWeeks - 1
				if (stars.doctor or 0) > 0 and math.random() < 0.15 * stars.doctor then
					p.injuryWeeks = p.injuryWeeks - 1
				end
			end
			if p.morale < 60 then
				p.morale = clamp(p.morale + 1, 0, 100)
			elseif p.morale > 80 then
				p.morale = clamp(p.morale - 1, 0, 100)
			end
		end
	end

	local function weeklyEvents()
		local events = {}
		if math.random() < 0.25 * state.facilities.youth and #state.squad < 25 then
			local p = newPlayer(clamp(squadAverage() - 15 + rand(0, 10) + state.facilities.youth * 2, 40, 75))
			p.age = rand(16, 18)
			p.contractYears = 2
			p.morale = 75
			table.insert(state.squad, p)
			table.insert(events, p.name .. " rejoint l'équipe première depuis le centre de formation.")
		end
		if math.random() < 0.12 and #state.squad > 16 then
			local p = choice(state.squad)
			local fee = math.floor(p.value * (0.9 + math.random() * 0.3) / 10000) * 10000
			local club = choice(AI_NAMES)
			table.insert(state.offers, {id = "offer_" .. tostring(math.random(100000)), player = p, club = club, fee = fee})
			table.insert(events, "Offre reçue de " .. club .. " pour " .. p.name .. " : " .. fmt(fee) .. ".")
		end
		return events
	end

	local function poisson(lambda)
		local L = math.exp(-lambda)
		local k = 0
		local p = 1
		while true do
			k = k + 1
			p = p * math.random()
			if p <= L then
				break
			end
		end
		return k - 1
	end

	local function quickScore(homeStrength, awayStrength)
		local diff = (homeStrength - awayStrength) / 10 + 0.25
		local hg = poisson(clamp(1.4 + diff * 0.35, 0.2, 4))
		local ag = poisson(clamp(1.2 - diff * 0.35, 0.2, 4))
		return hg, ag
	end

	local function clonePlayer(p)
		local c = {}
		for k, v in pairs(p) do
			if k ~= "attributes" then
				c[k] = v
			end
		end
		c.attributes = {}
		for k, v in pairs(p.attributes) do
			c.attributes[k] = v
		end
		return c
	end

	local function weightedShooter(team)
		local total = 0
		for _, p in ipairs(team) do
			local w = p.position == "ATT" and 5 or p.position == "MID" and 2.5 or p.position == "DEF" and 1 or 0.05
			total = total + w
		end
		local roll = math.random() * total
		for _, p in ipairs(team) do
			local w = p.position == "ATT" and 5 or p.position == "MID" and 2.5 or p.position == "DEF" and 1 or 0.05
			roll = roll - w
			if roll <= 0 then
				return p
			end
		end
		return team[#team]
	end

	local function addEvent(m, type, text)
		table.insert(m.events, {minute = m.minute, type = type, text = text})
	end

	local function rollChance(m, side, att, def)
		local isUser = side == "user"
		local mods = isUser and tacticMods(m.tactic) or {chance = 1}
		local attackScore = att.attack * 0.6 + att.midfield * 0.4
		local defenseScore = def.defense * 0.5 + def.gk * 0.5
		local strength = attackScore / math.max(defenseScore, 1)
		local p = clamp(0.065 * strength * mods.chance, 0.008, 0.4)
		if math.random() >= p then
			return
		end
		local team = isUser and m.userXI or m.oppXI
		local otherXI = isUser and m.oppXI or m.userXI
		local teamName = isUser and m.userName or m.oppName
		if isUser then
			m.shotsU = m.shotsU + 1
		else
			m.shotsO = m.shotsO + 1
		end
		local shooter = weightedShooter(team)
		local gkPlayer = nil
		for _, p in ipairs(otherXI) do
			if p.position == "GK" then
				gkPlayer = p
			end
		end
		local gkName = gkPlayer and gkPlayer.name or "le gardien"
		local onTarget = math.random() < 0.5
		if onTarget then
			if isUser then
				m.onU = m.onU + 1
			else
				m.onO = m.onO + 1
			end
		end
		local goalP = clamp(0.5 * (shooter.attributes.attack / math.max(def.gk, 1)), 0.05, 0.8)
		if math.random() < goalP then
			if isUser then
				m.userScore = m.userScore + 1
				m.ratings[shooter.id] = (m.ratings[shooter.id] or 0) + 1.2
			else
				m.oppScore = m.oppScore + 1
			end
			addEvent(m, "goal", shooter.name .. " marque pour " .. teamName .. " !")
		else
			if onTarget then
				addEvent(m, "chance", shooter.name .. " tire mais " .. gkName .. " réalise un arrêt !")
			else
				addEvent(m, "chance", shooter.name .. " rate sa tentative pour " .. teamName .. ".")
			end
		end
	end

	local function simulateMinute(m)
		if m.finished or m.halftimePending then
			return
		end
		m.minute = m.minute + 1
		local talkBonus = m.minute > 45 and m.talkBonus or 0
		local userRatings = teamRatings(m.userXI, m.tactic, m.userIsHome, m.fatigueGain, talkBonus)
		local oppRatings = teamRatings(m.oppXI, {mentality = "balanced", pressing = "normal", tempo = "normal", focus = "center"}, not m.userIsHome, m.fatigueGain, 0)
		local totalMid = userRatings.midfield + oppRatings.midfield
		local userPos = clamp(userRatings.midfield / math.max(totalMid, 1) * 100, 20, 80)
		m.posU = m.posU + userPos
		m.posO = m.posO + (100 - userPos)
		rollChance(m, "user", userRatings, oppRatings)
		rollChance(m, "opp", oppRatings, userRatings)
		local mods = tacticMods(m.tactic)
		for _, p in ipairs(m.userXI) do
			m.fatigueGain[p.id] = (m.fatigueGain[p.id] or 0) + 0.12 * mods.fatigue
		end
		for _, p in ipairs(m.oppXI) do
			m.fatigueGain[p.id] = (m.fatigueGain[p.id] or 0) + 0.12
		end
		if m.minute == 45 and not m.talkDone then
			m.halftimePending = true
			addEvent(m, "info", "Mi-temps.")
		end
		if m.minute >= 90 then
			m.finished = true
			addEvent(m, "info", "Coup de sifflet final !")
		end
	end

	local function applyTalk(choiceName)
		local m = liveMatch
		if not m.halftimePending then
			return
		end
		local bonus = 0
		local fatigue = 0
		local morale = 0
		local label = "Aucun discours particulier"
		if choiceName == "motivate" then
			bonus = 0.06
			fatigue = 3
			morale = 2
			label = "Motiver les joueurs"
		elseif choiceName == "calm" then
			bonus = 0.03
			fatigue = -2
			morale = 1
			label = "Calmer le jeu"
		elseif choiceName == "criticize" then
			bonus = 0.02
			morale = -4
			label = "Critiquer pour réagir"
		end
		m.talkBonus = bonus
		m.talkMorale = morale
		for _, p in ipairs(m.userXI) do
			m.fatigueGain[p.id] = (m.fatigueGain[p.id] or 0) + fatigue
		end
		m.talkDone = true
		m.halftimePending = false
		addEvent(m, "info", "Discours de mi-temps : " .. label .. ".")
		if resumeAfterTalk or matchPlaying then
			resumeAfterTalk = false
			matchPlaying = true
			matchGen = matchGen + 1
			startMatchLoop(matchGen)
		end
		refresh()
	end

	local function substitute(outP, inP)
		local m = liveMatch
		if not m or m.finished then
			notice = "Le match est terminé."
		elseif m.halftimePending then
			notice = "Fais d'abord ton discours de mi-temps."
		elseif m.subsUsed >= m.maxSubs then
			notice = "Plus de remplacements disponibles."
		elseif not outP or not inP then
			notice = "Choisis un joueur sortant et un joueur entrant."
		else
			local outIndex = nil
			local inIndex = nil
			for i, p in ipairs(m.userXI) do
				if p == outP then
					outIndex = i
				end
			end
			for i, p in ipairs(m.userBench) do
				if p == inP then
					inIndex = i
				end
			end
			if outIndex and inIndex then
				m.userXI[outIndex] = inP
				m.userBench[inIndex] = outP
				m.subsUsed = m.subsUsed + 1
				m.played[inP.id] = true
				m.ratings[inP.id] = m.ratings[inP.id] or 0
				m.fatigueGain[inP.id] = m.fatigueGain[inP.id] or 0
				addEvent(m, "sub", inP.name .. " remplace " .. outP.name .. ".")
				notice = "Remplacement effectué."
			else
				notice = "Remplacement invalide."
			end
		end
		subOut = nil
		subIn = nil
		refresh()
	end

	local function finishMatch(m)
		if m.applied then
			return m.summary
		end
		m.applied = true
		local win = m.userScore > m.oppScore
		local draw = m.userScore == m.oppScore
		local resultDelta = win and 0.4 or draw and 0.1 or -0.3
		local ratingsList = {}
		for _, p in ipairs(state.squad) do
			if m.played[p.id] then
				local d = m.ratings[p.id] or 0
				local rating = clamp(6 + d + resultDelta + (math.random() - 0.5) * 0.8, 4, 10)
				table.insert(ratingsList, {name = p.name, rating = math.floor(rating * 10) / 10})
			end
		end
		table.sort(ratingsList, function(a, b)
			return a.rating > b.rating
		end)
		for _, p in ipairs(state.squad) do
			if m.played[p.id] then
				p.fatigue = clamp(p.fatigue + (m.fatigueGain[p.id] or 0) + 6, 0, 100)
				local moraleDelta = (win and 6 or draw and 1 or -6) + m.talkMorale
				p.morale = clamp(p.morale + moraleDelta, 0, 100)
			end
		end
		local gate = 0
		if m.userIsHome then
			gate = state.facilities.stadium * 15000 + (win and 5000 or 0)
			state.money = state.money + gate
		end
		state.boardConfidence = clamp(state.boardConfidence + (win and 4 or draw and 0 or -5), 0, 100)
		m.summary = {userScore = m.userScore, oppScore = m.oppScore, win = win, draw = draw, ratings = ratingsList, gate = gate}
		return m.summary
	end

	local function recordFixture(m)
		local f = m.fixture
		if f.played then
			return
		end
		if f.home == 1 then
			f.hs = m.userScore
			f.as = m.oppScore
		else
			f.hs = m.oppScore
			f.as = m.userScore
		end
		f.played = true
	end

	local function speedDelay()
		if matchSpeed == 4 then
			return 0.25
		elseif matchSpeed == 2 then
			return 0.5
		end
		return 1
	end

	startMatchLoop = function(gen)
		task.spawn(function()
			while gen == matchGen and matchPlaying and liveMatch and not liveMatch.finished and not liveMatch.halftimePending do
				simulateMinute(liveMatch)
				if liveMatch.halftimePending then
					resumeAfterTalk = matchPlaying
					matchPlaying = false
				end
				if liveMatch.finished then
					matchPlaying = false
					finishMatch(liveMatch)
					recordFixture(liveMatch)
				end
				refresh()
				if gen == matchGen and matchPlaying and liveMatch and not liveMatch.finished and not liveMatch.halftimePending then
					task.wait(speedDelay())
				end
			end
		end)
	end

	local function kickoff()
		local f = userFixture()
		if not f or f.played then
			notice = "Match indisponible."
			refresh()
			return
		end
		local opp = opponentFor(f)
		ensureLineup()
		matchGen = matchGen + 1
		local bench = {}
		for _, p in ipairs(state.lineup.bench) do
			if p.injuryWeeks == 0 and inSquad(p) then
				table.insert(bench, p)
			end
		end
		local oppXi = bestLineup(opp.squad, "4-4-2")
		local oppPlayers = {}
		for _, p in ipairs(oppXi) do
			table.insert(oppPlayers, clonePlayer(p))
		end
		liveMatch = {
			minute = 0,
			userScore = 0,
			oppScore = 0,
			userIsHome = f.home == 1,
			userName = state.club.name,
			oppName = opp.name,
			userXI = state.lineup.xi,
			userBench = bench,
			oppXI = oppPlayers,
			subsUsed = 0,
			maxSubs = 3,
			tactic = {formation = state.tactic.formation, mentality = state.tactic.mentality, pressing = state.tactic.pressing, tempo = state.tactic.tempo, focus = state.tactic.focus},
			events = {{minute = 0, type = "info", text = "Coup d'envoi !"}},
			shotsU = 0,
			shotsO = 0,
			onU = 0,
			onO = 0,
			posU = 0,
			posO = 0,
			fatigueGain = {},
			ratings = {},
			played = {},
			talkDone = false,
			talkBonus = 0,
			talkMorale = 0,
			halftimePending = false,
			finished = false,
			applied = false,
			summary = nil,
			opp = opp,
			fixture = f,
		}
		for _, p in ipairs(liveMatch.userXI) do
			liveMatch.fatigueGain[p.id] = 0
			liveMatch.ratings[p.id] = 0
			liveMatch.played[p.id] = true
		end
		matchPlaying = false
		subOut = nil
		subIn = nil
		screenName = "match"
		refresh()
	end

	local function quickSim()
		local f = userFixture()
		if not f or f.played then
			notice = "Match indisponible."
			refresh()
			return
		end
		kickoff()
		local m = liveMatch
		local guard = 0
		while not m.finished and guard < 200 do
			simulateMinute(m)
			if m.halftimePending then
				applyTalk("neutral")
			end
			guard = guard + 1
		end
		finishMatch(m)
		recordFixture(m)
		matchPlaying = false
		matchGen = matchGen + 1
		screenName = "match"
		refresh()
	end

	local function seasonReview()
		local tableFinal = standings()
		local position = 1
		for i, row in ipairs(tableFinal) do
			if row.id == 1 then
				position = i
			end
		end
		local prizes = {[1] = 2000000, [2] = 1500000, [3] = 1000000, [4] = 700000, [5] = 500000, [6] = 400000}
		local prize = prizes[position] or 300000
		state.money = state.money + prize
		local success = position <= state.objective.target
		state.boardConfidence = clamp(state.boardConfidence + (success and 10 or -15), 0, 100)
		return {position = position, prize = prize, success = success, table = tableFinal}
	end

	local function doFinishWeek()
		local f = userFixture()
		if not f or not f.played then
			notice = "Joue d'abord ton match de la semaine."
			refresh()
			return
		end
		for _, fx in ipairs(state.league.fixtures) do
			if fx.week == state.week and not fx.played and fx.home ~= 1 and fx.away ~= 1 then
				local home = state.league.teams[fx.home]
				local away = state.league.teams[fx.away]
				local hg, ag = quickScore(home.strength, away.strength)
				fx.hs = hg
				fx.as = ag
				fx.played = true
			end
		end
		local ledger = applyWeeklyFinances()
		weeklyRecovery()
		refreshMarkets()
		local events = weeklyEvents()
		state.week = state.week + 1
		liveMatch = nil
		matchPlaying = false
		matchGen = matchGen + 1
		local msg = "Semaine terminée. Bilan financier : " .. fmt(ledger.total) .. "."
		if #events > 0 then
			msg = msg .. " " .. table.concat(events, " ")
		end
		if state.week > 18 then
			state.phase = "seasonEnd"
			state.review = seasonReview()
			screenName = "seasonEnd"
		else
			screenName = "dashboard"
		end
		notice = msg
		refresh()
	end

	local function startNextSeason()
		local previousPosition = state.review and state.review.position or 6
		state.season = state.season + 1
		for _, p in ipairs(state.squad) do
			p.age = p.age + 1
			p.contractYears = p.contractYears - 1
			p.fatigue = 0
		end
		local kept = {}
		for _, p in ipairs(state.squad) do
			if p.contractYears > 0 and p.age < 35 then
				table.insert(kept, p)
			end
		end
		state.squad = kept
		while #state.squad < 16 do
			table.insert(state.squad, newPlayer(clamp(squadAverage() - 12 + rand(-3, 5), 40, 70)))
		end
		state.offers = {}
		state.week = 1
		state.trainedWeek = 0
		state.presidentWeek = 0
		state.lastTraining = nil
		createLeague()
		local target = clamp(previousPosition - 2, 1, 10)
		state.objective = {target = target, label = target == 1 and "Rempoter le titre de champion" or "Terminer parmi les " .. tostring(target) .. " premiers"}
		state.phase = "playing"
		state.review = nil
		selectedPlayer = nil
		swapOut = nil
		liveMatch = nil
		matchPlaying = false
		matchGen = matchGen + 1
		ensureLineup()
		refreshMarkets()
		addMessage("Le président", "Saison " .. tostring(state.season), "Nouvelle saison ! Objectif : " .. state.objective.label .. ".")
		screenName = "dashboard"
		notice = "Bienvenue dans la saison " .. tostring(state.season) .. " !"
		refresh()
	end

	local function clearContent()
		for _, child in ipairs(content:GetChildren()) do
			if not child:IsA("UIListLayout") then
				child:Destroy()
			end
		end
		rowOrder = 0
	end

	local function addRow(height)
		rowOrder = rowOrder + 1
		local row = Instance.new("Frame")
		row.Size = UDim2.new(1, -12, 0, height)
		row.BackgroundTransparency = 1
		row.LayoutOrder = rowOrder
		row.Parent = content
		return row
	end

	local function addLabel(parent, text, x, xo, w, y, h, textSize, color)
		local l = Instance.new("TextLabel")
		l.Position = UDim2.new(x, xo, 0, y)
		l.Size = UDim2.new(w, 0, 0, h)
		l.BackgroundTransparency = 1
		l.Text = text
		l.TextColor3 = color or TEXT
		l.TextSize = textSize or 16
		l.Font = Enum.Font.Gotham
		l.TextXAlignment = Enum.TextXAlignment.Left
		l.TextWrapped = true
		l.Parent = parent
		return l
	end

	local function addButton(parent, text, x, xo, w, y, h, callback, primary, danger)
		local b = Instance.new("TextButton")
		b.Position = UDim2.new(x, xo, 0, y)
		b.Size = UDim2.new(w, 0, 0, h)
		b.BackgroundColor3 = danger and Color3.fromRGB(80, 30, 40) or primary and ACCENT_DARK or CARD_HOVER
		b.Text = text
		b.TextColor3 = TEXT
		b.TextSize = 14
		b.Font = Enum.Font.GothamBold
		corner(b, 8)
		b.Parent = parent
		b.MouseButton1Click:Connect(callback)
		return b
	end

	local function addNavButton(text, target)
		local b = Instance.new("TextButton")
		b.Size = UDim2.fromOffset(140, 36)
		b.BackgroundColor3 = CARD_HOVER
		b.Text = text
		b.TextColor3 = TEXT
		b.TextSize = 14
		b.Font = Enum.Font.Gotham
		corner(b, 18)
		b.Parent = nav
		navButtons[target] = b
		b.MouseButton1Click:Connect(function()
			screenName = target
			refresh()
		end)
	end

	addNavButton("Tableau de bord", "dashboard")
	addNavButton("Effectif", "squad")
	addNavButton("Recrutement", "market")
	addNavButton("Tactique", "tactic")
	addNavButton("Entraînement", "training")
	addNavButton("Infrastructures", "facilities")
	addNavButton("Adjoints", "staff")
	addNavButton("Discussions", "discussions")
	addNavButton("Calendrier", "calendar")
	addNavButton("Match", "match")

	refresh = function()
		if state and state.phase == "seasonEnd" then
			screenName = "seasonEnd"
		end
		if not state and screenName ~= "welcome" and screenName ~= "newClub" and screenName ~= "newTactic" then
			screenName = "welcome"
		end
		if state then
			clubLabel.Text = state.club.name
			weekLabel.Text = "Saison " .. tostring(state.season) .. " · Semaine " .. tostring(math.min(state.week, 18)) .. "/18 · " .. state.coachName
			moneyLabel.Text = fmt(state.money)
		else
			clubLabel.Text = "Foot Tycoon Roblox"
			weekLabel.Text = ""
			moneyLabel.Text = ""
		end
		for target, b in pairs(navButtons) do
			b.BackgroundColor3 = screenName == target and ACCENT_DARK or CARD_HOVER
		end
		clearContent()
		if not state then
			if screenName == "newClub" then
				renderNewClub()
			elseif screenName == "newTactic" then
				renderNewTactic()
			else
				renderWelcome()
			end
		elseif screenName == "squad" then
			renderSquad()
		elseif screenName == "market" then
			renderMarket()
		elseif screenName == "tactic" then
			renderTactic()
		elseif screenName == "training" then
			renderTraining()
		elseif screenName == "facilities" then
			renderFacilities()
		elseif screenName == "staff" then
			renderStaff()
		elseif screenName == "discussions" then
			renderDiscussions()
		elseif screenName == "calendar" then
			renderCalendar()
		elseif screenName == "match" then
			renderMatch()
		elseif screenName == "seasonEnd" then
			renderSeasonEnd()
		else
			renderDashboard()
		end
	end

	renderWelcome = function()
		if notice ~= "" then
			local row = addRow(44)
			addLabel(row, notice, 0, 4, 0.9, 8, 30, 14, WARNING)
			addButton(row, "✕", 0.92, 0, 0.08, 6, 32, function()
				notice = ""
				refresh()
			end)
		end
		local row = addRow(220)
		addLabel(row, "Foot Tycoon Roblox", 0, 0, 1, 10, 60, 36, ACCENT)
		addLabel(row, "Prends les rênes d'un club de football dans Roblox Studio : recrute, organise tes entraînements, gère tes infrastructures et ton staff, discute avec le président et les joueurs, et dirige tes matchs en direct avec contrôle de vitesse.", 0, 0, 1, 80, 70, 16, MUTED)
		addButton(row, "Nouvelle partie", 0.35, 0, 0.3, 160, 48, function()
			draft = {template = nil, formation = "4-4-2", mentality = "balanced", coachName = ""}
			screenName = "newClub"
			refresh()
		end, true)
	end

	renderNewClub = function()
		local row = addRow(70)
		addLabel(row, "Choisis ton club", 0, 0, 1, 4, 40, 24, ACCENT)
		local box = Instance.new("TextBox")
		box.Size = UDim2.new(0.6, 0, 0, 36)
		box.Position = UDim2.fromOffset(0, 34)
		box.BackgroundColor3 = CARD
		box.Text = draft.coachName
		box.PlaceholderText = "Ton nom d'entraîneur"
		box.TextColor3 = TEXT
		box.TextSize = 16
		box.Font = Enum.Font.Gotham
		box.Parent = row
		draft.coachBox = box
		for _, template in ipairs(CLUB_TEMPLATES) do
			local card = addRow(126)
			addLabel(card, template.name .. " — " .. template.stadium, 0, 4, 0.6, 6, 30, 20, TEXT)
			addLabel(card, "Effectif : " .. tostring(template.strength) .. " · Budget : " .. fmt(template.money) .. " · Objectif : Top " .. tostring(template.objective), 0, 4, 0.75, 38, 26, 14, MUTED)
			addLabel(card, template.blurb, 0, 4, 0.75, 66, 40, 14, MUTED)
			addButton(card, draft.template and draft.template.key == template.key and "Choisi" or "Choisir", 0.8, 0, 0.18, 40, 44, function()
				draft.template = template
				draft.coachName = draft.coachBox and draft.coachBox.Text or draft.coachName
				refresh()
			end, draft.template and draft.template.key == template.key)
		end
		local row = addRow(60)
		addButton(row, "Continuer", 0.35, 0, 0.3, 6, 44, function()
			draft.coachName = draft.coachBox and draft.coachBox.Text or draft.coachName
			if not draft.template then
				notice = "Choisis un club."
			else
				screenName = "newTactic"
			end
			refresh()
		end, true)
	end

	renderNewTactic = function()
		local row = addRow(70)
		addLabel(row, "Choisis ta tactique de départ", 0, 0, 1, 4, 40, 24, ACCENT)
		local formationRow = addRow(70)
		addLabel(formationRow, "Formation", 0, 0, 1, 0, 24, 14, MUTED)
		local x = 0
		for _, opt in ipairs(FORMATION_OPTS) do
			addButton(formationRow, opt[2], x, 0, 0.22, 30, 34, function()
				draft.formation = opt[1]
				refresh()
			end, draft.formation == opt[1])
			x = x + 0.24
		end
		local mentalityRow = addRow(70)
		addLabel(mentalityRow, "Mentalité", 0, 0, 1, 0, 24, 14, MUTED)
		x = 0
		for _, opt in ipairs(MENTALITY_OPTS) do
			addButton(mentalityRow, opt[2], x, 0, 0.3, 30, 34, function()
				draft.mentality = opt[1]
				refresh()
			end, draft.mentality == opt[1])
			x = x + 0.32
		end
		local startRow = addRow(60)
		addButton(startRow, "Commencer la saison", 0.3, 0, 0.4, 6, 44, function()
			newGame(draft.template)
			refresh()
		end, true)
	end

	renderDashboard = function()
		if notice ~= "" then
			local row = addRow(44)
			addLabel(row, notice, 0, 4, 0.9, 8, 30, 14, WARNING)
			addButton(row, "✕", 0.92, 0, 0.08, 6, 32, function()
				notice = ""
				refresh()
			end)
		end
		local row = addRow(130)
		addLabel(row, "Objectif du président : " .. state.objective.label, 0, 4, 0.9, 6, 26, 16, TEXT)
		addLabel(row, "Confiance : " .. tostring(state.boardConfidence) .. "/100 · Masse salariale : " .. fmt(wageBill()) .. "/sem", 0, 4, 0.9, 36, 26, 14, MUTED)
		addLabel(row, "Entraînement de la semaine : " .. (state.trainedWeek == state.week and "fait" or "à faire"), 0, 4, 0.9, 66, 26, 14, MUTED)
		local fixture = userFixture()
		local matchRow = addRow(100)
		if fixture then
			local opp = opponentFor(fixture)
			addLabel(matchRow, (fixture.home == 1 and "À domicile" or "À l'extérieur") .. " contre " .. opp.name, 0, 4, 0.7, 6, 30, 18, TEXT)
			if fixture.played then
				addLabel(matchRow, "Match terminé : " .. tostring(fixture.hs) .. " - " .. tostring(fixture.as), 0, 4, 0.7, 40, 26, 14, ACCENT)
				addButton(matchRow, "Terminer la semaine", 0.72, 0, 0.26, 36, 44, doFinishWeek, true)
			else
				addButton(matchRow, "Aller au match", 0.72, 0, 0.26, 36, 44, function()
					screenName = "match"
					refresh()
				end, true)
			end
		else
			addLabel(matchRow, "Aucun match programmé.", 0, 4, 0.9, 10, 30, 16, MUTED)
		end
		for i = 1, math.min(3, #state.messages) do
			local m = state.messages[i]
			local msgRow = addRow(76)
			addLabel(msgRow, m.subject .. " — " .. m.from, 0, 4, 0.95, 4, 26, 15, TEXT)
			addLabel(msgRow, m.body, 0, 4, 0.95, 32, 40, 13, MUTED)
		end
	end

	renderSquad = function()
		ensureLineup()
		local compRow = addRow(56)
		addLabel(compRow, "Composition " .. state.tactic.formation, 0, 4, 0.6, 10, 30, 18, ACCENT)
		addButton(compRow, "Composition automatique", 0.65, 0, 0.32, 8, 38, function()
			autoLineup()
			swapOut = nil
			refresh()
		end)
		if swapOut then
			local swapRow = addRow(50)
			addLabel(swapRow, "Choisis un joueur du banc pour remplacer " .. swapOut.name .. ".", 0, 4, 0.9, 8, 30, 14, WARNING)
		end
		for i, p in ipairs(state.lineup.xi) do
			local row = addRow(44)
			addLabel(row, tostring(i) .. ". " .. p.name .. " (" .. POS_LABEL[p.position] .. ", " .. tostring(math.floor(overall(p))) .. ")", 0, 4, 0.7, 8, 28, 14, TEXT)
			addButton(row, "Remplacer", 0.78, 0, 0.2, 6, 32, function()
				swapOut = p
				notice = "Choisis un joueur du banc."
				refresh()
			end)
		end
		if swapOut then
			for _, p in ipairs(state.lineup.bench) do
				local row = addRow(44)
				addLabel(row, "Banc : " .. p.name .. " (" .. tostring(math.floor(overall(p))) .. ")", 0, 4, 0.7, 8, 28, 14, MUTED)
				addButton(row, "Mettre à la place", 0.72, 0, 0.26, 6, 32, function()
					for xi = 1, #state.lineup.xi do
						if state.lineup.xi[xi] == swapOut then
							state.lineup.xi[xi] = p
						end
					end
					for bi = 1, #state.lineup.bench do
						if state.lineup.bench[bi] == p then
							state.lineup.bench[bi] = swapOut
						end
					end
					swapOut = nil
					refresh()
				end, true)
			end
		end
		local squadRow = addRow(40)
		addLabel(squadRow, "Effectif (" .. tostring(#state.squad) .. "/25) — clique sur Gérer pour discuter avec un joueur.", 0, 4, 0.95, 6, 28, 15, ACCENT)
		local sorted = {}
		for _, p in ipairs(state.squad) do
			table.insert(sorted, p)
		end
		table.sort(sorted, function(a, b)
			return overall(a) > overall(b)
		end)
		for _, p in ipairs(sorted) do
			local row = addRow(46)
			addLabel(row, p.name .. (p.isCaptain and " (C)" or "") .. (p.injuryWeeks > 0 and " — blessé " .. tostring(p.injuryWeeks) .. " sem." or ""), 0, 4, 0.35, 8, 28, 14, p.injuryWeeks > 0 and DANGER or TEXT)
			addLabel(row, POS_LABEL[p.position], 0.35, 0, 0.12, 8, 28, 14, MUTED)
			addLabel(row, tostring(p.age) .. " ans", 0.47, 0, 0.1, 8, 28, 14, MUTED)
			addLabel(row, "OvR " .. tostring(math.floor(overall(p))), 0.57, 0, 0.12, 8, 28, 14, TEXT)
			addLabel(row, "Morale " .. tostring(p.morale) .. " · Fatigue " .. tostring(p.fatigue), 0.69, 0, 0.2, 8, 28, 14, MUTED)
			addButton(row, "Gérer", 0.9, 0, 0.1, 6, 32, function()
				selectedPlayer = p
				refresh()
			end)
		end
		if selectedPlayer then
			local p = selectedPlayer
			local detail = addRow(250)
			addLabel(detail, "Discuter avec " .. p.name, 0, 4, 0.9, 4, 30, 20, ACCENT)
			addLabel(detail, POS_LABEL[p.position] .. " · " .. tostring(p.age) .. " ans · Contrat : " .. tostring(p.contractYears) .. " an(s) · Salaire : " .. fmt(p.wage) .. " · Valeur : " .. fmt(p.value), 0, 4, 0.95, 36, 26, 13, MUTED)
			addLabel(detail, "Morale : " .. tostring(p.morale) .. "/100 · Fatigue : " .. tostring(p.fatigue) .. "/100", 0, 4, 0.45, 70, 26, 14, TEXT)
			addLabel(detail, "Attaque " .. tostring(p.attributes.attack) .. " · Milieu " .. tostring(p.attributes.midfield) .. " · Défense " .. tostring(p.attributes.defense) .. " · Physique " .. tostring(p.attributes.physical) .. " · Gardien " .. tostring(p.attributes.goalkeeping), 0.45, 0, 0.5, 70, 60, 13, MUTED)
			addButton(detail, "Encourager (+4 morale)", 0, 4, 0.3, 110, 38, function()
				if p.lastTalkWeek == state.week then
					notice = "Tu as déjà discuté avec ce joueur cette semaine."
				else
					p.lastTalkWeek = state.week
					p.morale = clamp(p.morale + 4, 0, 100)
					notice = "Discussion positive, morale améliorée."
				end
				refresh()
			end)
			addButton(detail, "Prime de 50 000 € (+12 morale)", 0.32, 4, 0.34, 110, 38, function()
				if p.lastTalkWeek == state.week then
					notice = "Tu as déjà discuté avec ce joueur cette semaine."
				elseif state.money < 50000 then
					notice = "Fonds insuffisants."
				else
					p.lastTalkWeek = state.week
					state.money = state.money - 50000
					p.morale = clamp(p.morale + 12, 0, 100)
					notice = "Prime versée, morale en hausse."
				end
				refresh()
			end)
			addButton(detail, "Prolonger le contrat", 0.68, 4, 0.28, 110, 38, function()
				if p.contractYears > 2 then
					notice = "Ce joueur est encore sous contrat pour un moment."
				else
					p.wage = math.floor(p.wage * 1.15 / 50) * 50
					p.contractYears = p.contractYears + 2
					p.morale = clamp(p.morale + 5, 0, 100)
					notice = "Contrat prolongé."
				end
				refresh()
			end)
			addButton(detail, "Vendre (" .. fmt(p.value) .. ")", 0, 4, 0.3, 160, 38, function()
				if #state.squad <= 16 then
					notice = "Effectif trop réduit pour vendre (16 minimum)."
				else
					state.money = state.money + p.value
					for i, x in ipairs(state.squad) do
						if x == p then
							table.remove(state.squad, i)
							break
						end
					end
					selectedPlayer = nil
					notice = "Joueur vendu : " .. fmt(p.value)
					ensureLineup()
				end
				refresh()
			end, false, true)
		end
	end

	renderMarket = function()
		local row = addRow(50)
		addLabel(row, "Mercato — six joueurs proposés, marché renouvelé chaque semaine.", 0, 4, 0.95, 8, 30, 15, ACCENT)
		for _, p in ipairs(state.transferMarket) do
			local playerRow = addRow(52)
			addLabel(playerRow, p.name, 0, 4, 0.25, 8, 28, 14, TEXT)
			addLabel(playerRow, POS_LABEL[p.position] .. " · " .. tostring(p.age) .. " ans", 0.25, 0, 0.2, 8, 28, 14, MUTED)
			addLabel(playerRow, "OvR " .. tostring(math.floor(overall(p))), 0.45, 0, 0.12, 8, 28, 14, TEXT)
			addLabel(playerRow, fmt(p.askingPrice) .. " · " .. fmt(p.wage) .. "/sem", 0.57, 0, 0.25, 8, 28, 14, MUTED)
			addButton(playerRow, "Recruter", 0.85, 0, 0.14, 8, 36, function()
				if #state.squad >= 25 then
					notice = "Effectif au maximum (25 joueurs)."
				elseif state.money < p.askingPrice then
					notice = "Fonds insuffisants."
				else
					state.money = state.money - p.askingPrice
					p.morale = 65
					for i, x in ipairs(state.transferMarket) do
						if x == p then
							table.remove(state.transferMarket, i)
							break
						end
					end
					table.insert(state.squad, p)
					notice = p.name .. " rejoint ton effectif !"
				end
				refresh()
			end, true)
		end
	end

	local function optionGroup(parent, title, options, current, callback)
		local row = addRow(74)
		addLabel(row, title, 0, 4, 0.95, 0, 24, 14, MUTED)
		local x = 0
		for _, opt in ipairs(options) do
			addButton(row, opt[2], x, 4, 0.18, 32, 34, function()
				callback(opt[1])
				refresh()
			end, current == opt[1])
			x = x + 0.19
		end
		return row
	end

	renderTactic = function()
		local row = addRow(50)
		addLabel(row, "Tactique d'équipe", 0, 4, 0.95, 8, 30, 20, ACCENT)
		optionGroup(row, "Formation", FORMATION_OPTS, state.tactic.formation, function(value)
			state.tactic.formation = value
			state.lineup = nil
			ensureLineup()
		end)
		optionGroup(row, "Mentalité", MENTALITY_OPTS, state.tactic.mentality, function(value)
			state.tactic.mentality = value
		end)
		optionGroup(row, "Pressing", PRESSING_OPTS, state.tactic.pressing, function(value)
			state.tactic.pressing = value
		end)
		optionGroup(row, "Tempo", TEMPO_OPTS, state.tactic.tempo, function(value)
			state.tactic.tempo = value
		end)
		optionGroup(row, "Focus offensif", FOCUS_OPTS, state.tactic.focus, function(value)
			state.tactic.focus = value
		end)
	end

	renderTraining = function()
		local row = addRow(50)
		addLabel(row, "Entraînement de la semaine", 0, 4, 0.95, 8, 30, 20, ACCENT)
		optionGroup(row, "Objectif collectif", TRAIN_OPTS, state.training.teamFocus, function(value)
			state.training.teamFocus = value
		end)
		optionGroup(row, "Intensité", INTENSITY_OPTS, state.training.intensity, function(value)
			state.training.intensity = value
		end)
		if #state.squad > 0 then
			trainingPlayerIndex = clamp(trainingPlayerIndex, 1, #state.squad)
			local p = state.squad[trainingPlayerIndex]
			local individualRow = addRow(74)
			addLabel(individualRow, "Travail individuel : " .. p.name, 0, 4, 0.7, 4, 28, 15, TEXT)
			addButton(individualRow, "<", 0.72, 0, 0.1, 4, 34, function()
				trainingPlayerIndex = trainingPlayerIndex <= 1 and #state.squad or trainingPlayerIndex - 1
				refresh()
			end)
			addButton(individualRow, ">", 0.84, 0, 0.1, 4, 34, function()
				trainingPlayerIndex = trainingPlayerIndex >= #state.squad and 1 or trainingPlayerIndex + 1
				refresh()
			end)
			local x = 0
			for _, opt in ipairs(ATTR_OPTS) do
				addButton(individualRow, opt[2], x, 4, 0.18, 38, 32, function()
					trainingAttribute = opt[1]
					refresh()
				end, trainingAttribute == opt[1])
				x = x + 0.19
			end
		end
		local actionRow = addRow(60)
		if state.trainedWeek == state.week then
			addLabel(actionRow, "Entraînement déjà effectué cette semaine.", 0, 4, 0.9, 10, 30, 15, ACCENT)
		else
			addButton(actionRow, "Appliquer l'entraînement", 0.3, 0, 0.4, 6, 44, applyTraining, true)
		end
		if state.lastTraining and state.lastTraining.week == state.week then
			local report = state.lastTraining.report
			local reportRow = addRow(90)
			addLabel(reportRow, "Résultat : " .. tostring(report.progress) .. " joueurs ont progressé. Fatigue ajoutée : " .. tostring(report.fatigueGain) .. ".", 0, 4, 0.95, 4, 28, 14, TEXT)
			if #report.injured > 0 then
				addLabel(reportRow, "Blessés : " .. table.concat(report.injured, ", "), 0, 4, 0.95, 36, 28, 14, DANGER)
			end
			for _, message in ipairs(report.messages) do
				addLabel(reportRow, message, 0, 4, 0.95, 60, 24, 13, MUTED)
			end
		end
	end

	renderFacilities = function()
		local row = addRow(50)
		addLabel(row, "Infrastructures", 0, 4, 0.95, 8, 30, 20, ACCENT)
		for _, key in ipairs(FACILITY_KEYS) do
			local info = FACILITY_INFO[key]
			local level = state.facilities[key]
			local card = addRow(110)
			addLabel(card, info.label .. " — niveau " .. tostring(level) .. "/5", 0, 4, 0.6, 6, 30, 18, TEXT)
			addLabel(card, info.description, 0, 4, 0.7, 38, 40, 14, MUTED)
			if level >= 5 then
				addLabel(card, "Niveau maximum", 0.75, 0, 0.22, 40, 30, 14, ACCENT)
			else
				local cost = 300000 * level * level
				addButton(card, "Améliorer — " .. fmt(cost), 0.72, 0, 0.26, 36, 44, function()
					if state.money < cost then
						notice = "Fonds insuffisants."
					else
						state.money = state.money - cost
						state.facilities[key] = level + 1
						notice = info.label .. " amélioré !"
					end
					refresh()
				end, true)
			end
		end
	end

	renderStaff = function()
		local row = addRow(50)
		addLabel(row, "Mon staff — " .. fmt(staffBill()) .. "/sem", 0, 4, 0.95, 8, 30, 20, ACCENT)
		if #state.staff == 0 then
			local emptyRow = addRow(40)
			addLabel(emptyRow, "Aucun adjoint pour le moment.", 0, 4, 0.9, 6, 28, 14, MUTED)
		end
		for _, m in ipairs(state.staff) do
			local staffRow = addRow(48)
			addLabel(staffRow, m.name, 0, 4, 0.3, 8, 28, 14, TEXT)
			addLabel(staffRow, STAFF_ROLES[m.role], 0.3, 0, 0.25, 8, 28, 14, MUTED)
			addLabel(staffRow, string.rep("★", m.stars) .. string.rep("☆", 5 - m.stars), 0.55, 0, 0.15, 8, 28, 14, WARNING)
			addLabel(staffRow, fmt(m.salary) .. "/sem", 0.7, 0, 0.15, 8, 28, 14, MUTED)
			addButton(staffRow, "Licencier", 0.88, 0, 0.12, 8, 32, function()
				for i, x in ipairs(state.staff) do
					if x == m then
						table.remove(state.staff, i)
						break
					end
				end
				notice = "Adjoint licencié."
				refresh()
			end, false, true)
		end
		local marketRow = addRow(50)
		addLabel(marketRow, "Candidats — un seul adjoint par poste.", 0, 4, 0.95, 8, 30, 18, ACCENT)
		for _, m in ipairs(state.staffMarket) do
			local candidateRow = addRow(48)
			addLabel(candidateRow, m.name, 0, 4, 0.3, 8, 28, 14, TEXT)
			addLabel(candidateRow, STAFF_ROLES[m.role], 0.3, 0, 0.25, 8, 28, 14, MUTED)
			addLabel(candidateRow, string.rep("★", m.stars) .. string.rep("☆", 5 - m.stars), 0.55, 0, 0.15, 8, 28, 14, WARNING)
			addLabel(candidateRow, fmt(m.salary) .. "/sem", 0.7, 0, 0.12, 8, 28, 14, MUTED)
			addButton(candidateRow, "Recruter", 0.85, 0, 0.14, 8, 32, function()
				for _, x in ipairs(state.staff) do
					if x.role == m.role then
						notice = "Ce poste est déjà pourvu."
						refresh()
						return
					end
				end
				table.insert(state.staff, m)
				for i, x in ipairs(state.staffMarket) do
					if x == m then
						table.remove(state.staffMarket, i)
						break
					end
				end
				notice = "Adjoint recruté !"
				refresh()
			end, true)
		end
	end

	renderDiscussions = function()
		local presidentRow = addRow(150)
		addLabel(presidentRow, "Le président", 0, 4, 0.9, 4, 30, 20, ACCENT)
		addLabel(presidentRow, "Confiance : " .. tostring(state.boardConfidence) .. "/100 · Objectif : " .. state.objective.label, 0, 4, 0.95, 38, 28, 14, TEXT)
		if state.presidentWeek == state.week then
			addLabel(presidentRow, "Tu as déjà rencontré le président cette semaine.", 0, 4, 0.9, 74, 26, 13, MUTED)
		else
			addButton(presidentRow, "Demander des fonds extraordinaires", 0, 4, 0.5, 74, 40, function()
				state.presidentWeek = state.week
				if state.boardConfidence >= 55 and math.random() < state.boardConfidence / 100 then
					local amount = 200000 + state.club.reputation * 100000
					state.money = state.money + amount
					state.boardConfidence = clamp(state.boardConfidence - 8, 0, 100)
					notice = "Le président débloque " .. fmt(amount) .. " !"
				else
					state.boardConfidence = clamp(state.boardConfidence - 2, 0, 100)
					notice = "Le président refuse..."
				end
				refresh()
			end, true)
		end
		local offersRow = addRow(50)
		addLabel(offersRow, "Offres de transfert", 0, 4, 0.95, 8, 30, 18, ACCENT)
		if #state.offers == 0 then
			local emptyRow = addRow(36)
			addLabel(emptyRow, "Aucune offre en attente.", 0, 4, 0.9, 4, 26, 14, MUTED)
		end
		for _, offer in ipairs(state.offers) do
			local offerRow = addRow(56)
			addLabel(offerRow, offer.club .. " veut acheter " .. offer.player.name .. " pour " .. fmt(offer.fee) .. ".", 0, 4, 0.65, 12, 30, 14, TEXT)
			addButton(offerRow, "Accepter", 0.68, 0, 0.14, 10, 36, function()
				if #state.squad <= 16 then
					notice = "Effectif trop réduit pour vendre."
				else
					state.money = state.money + offer.fee
					for i, p in ipairs(state.squad) do
						if p == offer.player then
							table.remove(state.squad, i)
							break
						end
					end
					for i, x in ipairs(state.offers) do
						if x == offer then
							table.remove(state.offers, i)
							break
						end
					end
					notice = "Transfert accepté : " .. fmt(offer.fee)
					ensureLineup()
				end
				refresh()
			end, true)
			addButton(offerRow, "Refuser", 0.84, 0, 0.14, 10, 36, function()
				for i, x in ipairs(state.offers) do
					if x == offer then
						table.remove(state.offers, i)
						break
					end
				end
				notice = "Offre refusée."
				refresh()
			end)
		end
		local messagesRow = addRow(50)
		addLabel(messagesRow, "Messages", 0, 4, 0.95, 8, 30, 18, ACCENT)
		for _, m in ipairs(state.messages) do
			local messageRow = addRow(76)
			addLabel(messageRow, m.subject .. " — " .. m.from .. " (saison " .. tostring(m.season) .. ", semaine " .. tostring(m.week) .. ")", 0, 4, 0.95, 4, 26, 14, TEXT)
			addLabel(messageRow, m.body, 0, 4, 0.95, 32, 40, 13, MUTED)
		end
	end

	renderCalendar = function()
		local row = addRow(50)
		addLabel(row, "Classement", 0, 4, 0.95, 8, 30, 20, ACCENT)
		local tableFinal = standings()
		for i, r in ipairs(tableFinal) do
			local standingRow = addRow(34)
			addLabel(standingRow, tostring(i) .. ". " .. r.name .. (r.id == 1 and " (toi)" or ""), 0, 4, 0.5, 4, 26, 14, r.id == 1 and ACCENT or TEXT)
			addLabel(standingRow, tostring(r.played) .. " matchs · " .. tostring(r.won) .. " V · " .. tostring(r.drawn) .. " N · " .. tostring(r.lost) .. " D", 0.5, 0, 0.3, 4, 26, 13, MUTED)
			addLabel(standingRow, tostring(r.points) .. " pts", 0.85, 0, 0.14, 4, 26, 14, TEXT)
		end
		local fixturesRow = addRow(50)
		addLabel(fixturesRow, "Calendrier (18 semaines)", 0, 4, 0.95, 8, 30, 20, ACCENT)
		for _, f in ipairs(state.league.fixtures) do
			local home = state.league.teams[f.home]
			local away = state.league.teams[f.away]
			local involvesUser = f.home == 1 or f.away == 1
			local fixtureRow = addRow(32)
			local score = f.played and (tostring(f.hs) .. " - " .. tostring(f.as)) or f.week == state.week and "À venir" or "—"
			addLabel(fixtureRow, "S" .. tostring(f.week) .. " · " .. home.name .. " " .. score .. " " .. away.name .. (involvesUser and " (toi)" or ""), 0, 4, 0.95, 4, 24, 13, involvesUser and f.week == state.week and ACCENT or MUTED)
		end
	end

	renderMatch = function()
		if not liveMatch then
			local fixture = userFixture()
			if not fixture then
				local row = addRow(60)
				addLabel(row, "Aucun match cette semaine.", 0, 4, 0.9, 10, 30, 16, MUTED)
				return
			end
			if fixture.played then
				local row = addRow(100)
				addLabel(row, "Match de la semaine terminé", 0, 4, 0.9, 6, 30, 20, ACCENT)
				addLabel(row, "Score : " .. tostring(fixture.hs) .. " - " .. tostring(fixture.as), 0, 4, 0.9, 40, 26, 16, TEXT)
				addButton(row, "Terminer la semaine", 0.6, 0, 0.35, 50, 44, doFinishWeek, true)
				return
			end
			local opp = opponentFor(fixture)
			local isHome = fixture.home == 1
			ensureLineup()
			local ratings = teamRatings(state.lineup.xi, state.tactic, isHome, nil, 0)
			local row = addRow(210)
			addLabel(row, (isHome and "À domicile" or "À l'extérieur") .. " contre " .. opp.name, 0, 4, 0.95, 4, 34, 22, ACCENT)
			addLabel(row, state.club.stadium .. " · Semaine " .. tostring(state.week) .. " · Saison " .. tostring(state.season), 0, 4, 0.95, 42, 26, 14, MUTED)
			addLabel(row, "Attaque : " .. tostring(math.floor(ratings.attack)) .. " · Milieu : " .. tostring(math.floor(ratings.midfield)) .. " · Défense : " .. tostring(math.floor(ratings.defense)), 0, 4, 0.95, 74, 26, 15, TEXT)
			addLabel(row, "Tactique : " .. state.tactic.formation .. " · Pressing " .. state.tactic.pressing .. " · Tempo " .. state.tactic.tempo, 0, 4, 0.95, 104, 26, 14, MUTED)
			addButton(row, "Coup d'envoi interactif", 0, 4, 0.45, 140, 46, kickoff, true)
			addButton(row, "Simulation rapide", 0.5, 4, 0.45, 140, 46, quickSim)
			return
		end
		local m = liveMatch
		local scoreRow = addRow(110)
		addLabel(scoreRow, m.userName .. (m.userIsHome and " (dom.)" or " (ext.)"), 0, 4, 0.35, 8, 34, 18, TEXT)
		addLabel(scoreRow, tostring(m.userScore) .. " - " .. tostring(m.oppScore), 0.35, 0, 0.3, 0, 60, 44, ACCENT)
		addLabel(scoreRow, m.oppName, 0.65, 0, 0.35, 8, 34, 18, TEXT)
		addLabel(scoreRow, tostring(m.minute) .. "/90'" .. (m.finished and " — terminé" or m.halftimePending and " — mi-temps" or " — en direct"), 0, 4, 0.95, 70, 28, 16, WARNING)
		if not m.finished then
			local totalPos = m.posU + m.posO
			local userPos = totalPos > 0 and math.floor(m.posU / totalPos * 100) or 50
			local statsRow = addRow(70)
			addLabel(statsRow, "Possession : " .. tostring(userPos) .. "% - " .. tostring(100 - userPos) .. "% · Tirs : " .. tostring(m.shotsU) .. " - " .. tostring(m.shotsO) .. " · Cadrés : " .. tostring(m.onU) .. " - " .. tostring(m.onO), 0, 4, 0.95, 8, 28, 14, TEXT)
			local controlsRow = addRow(110)
			addButton(controlsRow, matchPlaying and "Pause" or "Lancer le match", 0, 4, 0.3, 4, 40, function()
				matchPlaying = not matchPlaying
				matchGen = matchGen + 1
				if matchPlaying then
					startMatchLoop(matchGen)
				end
				refresh()
			end, true)
			addButton(controlsRow, "Minute par minute", 0.32, 4, 0.3, 4, 40, function()
				matchPlaying = false
				matchGen = matchGen + 1
				simulateMinute(m)
				if m.halftimePending then
					resumeAfterTalk = false
				end
				if m.finished then
					finishMatch(m)
					recordFixture(m)
				end
				refresh()
			end)
			addLabel(controlsRow, "Vitesse du direct :", 0, 4, 0.25, 54, 26, 13, MUTED)
			local x = 0.25
			for _, speed in ipairs({1, 2, 4}) do
				addButton(controlsRow, "×" .. tostring(speed), x, 4, 0.1, 50, 34, function()
					matchSpeed = speed
					matchGen = matchGen + 1
					if matchPlaying then
						startMatchLoop(matchGen)
					end
					refresh()
				end, matchSpeed == speed)
				x = x + 0.11
			end
			addLabel(controlsRow, "Remplacements : " .. tostring(m.subsUsed) .. "/" .. tostring(m.maxSubs), 0.65, 4, 0.3, 54, 26, 13, MUTED)
		end
		if m.halftimePending then
			local talkRow = addRow(70)
			addLabel(talkRow, "Mi-temps : que fais-tu ?", 0, 4, 0.95, 0, 28, 17, WARNING)
			addButton(talkRow, "Motiver", 0, 4, 0.28, 34, 34, function()
				applyTalk("motivate")
			end, true)
			addButton(talkRow, "Calmer", 0.3, 4, 0.28, 34, 34, function()
				applyTalk("calm")
			end)
			addButton(talkRow, "Critiquer", 0.6, 4, 0.28, 34, 34, function()
				applyTalk("criticize")
			end)
		end
		if not m.finished then
			optionGroup(content, "Mentalité en match", MENTALITY_OPTS, m.tactic.mentality, function(value)
				m.tactic.mentality = value
			end)
			optionGroup(content, "Pressing en match", PRESSING_OPTS, m.tactic.pressing, function(value)
				m.tactic.pressing = value
			end)
			optionGroup(content, "Tempo en match", TEMPO_OPTS, m.tactic.tempo, function(value)
				m.tactic.tempo = value
			end)
			optionGroup(content, "Focus en match", FOCUS_OPTS, m.tactic.focus, function(value)
				m.tactic.focus = value
			end)
			local subsRow = addRow(50)
			addLabel(subsRow, "Remplacements — choisis un sortant puis un entrant.", 0, 4, 0.95, 8, 28, 14, ACCENT)
			for _, p in ipairs(m.userXI) do
				local outRow = addRow(38)
				addLabel(outRow, p.name .. " (" .. POS_LABEL[p.position] .. ")", 0, 4, 0.7, 6, 26, 13, subOut == p and WARNING or TEXT)
				addButton(outRow, "Sortant", 0.8, 0, 0.18, 4, 30, function()
					subOut = p
					refresh()
				end, subOut == p)
			end
			for _, p in ipairs(m.userBench) do
				local inRow = addRow(38)
				addLabel(inRow, "Banc : " .. p.name .. " (OvR " .. tostring(math.floor(overall(p))) .. ")", 0, 4, 0.7, 6, 26, 13, subIn == p and WARNING or TEXT)
				addButton(inRow, "Entrant", 0.8, 0, 0.18, 4, 30, function()
					subIn = p
					refresh()
				end, subIn == p)
			end
			local confirmRow = addRow(50)
			addButton(confirmRow, "Confirmer le remplacement", 0.3, 0, 0.4, 4, 40, function()
				substitute(subOut, subIn)
			end, true)
		end
		local feedRow = addRow(40)
		addLabel(feedRow, m.finished and "Résumé du match" or "Commentaire en direct", 0, 4, 0.95, 4, 28, 17, ACCENT)
		local startIndex = math.max(1, #m.events - 14)
		for i = #m.events, startIndex, -1 do
			local e = m.events[i]
			local eventRow = addRow(36)
			addLabel(eventRow, tostring(e.minute) .. "' · " .. e.text, 0, 4, 0.95, 4, 28, 13, e.type == "goal" and ACCENT or e.type == "info" and WARNING or MUTED)
		end
		if m.finished and m.summary then
			local s = m.summary
			local resultRow = addRow(100)
			addLabel(resultRow, (s.win and "Victoire ! " or s.draw and "Match nul " or "Défaite ") .. tostring(s.userScore) .. " - " .. tostring(s.oppScore), 0, 4, 0.95, 4, 34, 22, s.win and ACCENT or DANGER)
			if s.gate > 0 then
				addLabel(resultRow, "Recettes de billetterie : " .. fmt(s.gate), 0, 4, 0.95, 40, 26, 14, WARNING)
			end
			addButton(resultRow, "Retour au tableau de bord", 0, 4, 0.45, 54, 40, function()
				liveMatch = nil
				matchPlaying = false
				matchGen = matchGen + 1
				screenName = "dashboard"
				refresh()
			end, true)
			addButton(resultRow, "Terminer la semaine", 0.5, 4, 0.45, 54, 40, doFinishWeek)
			for _, r in ipairs(s.ratings) do
				local ratingRow = addRow(30)
				addLabel(ratingRow, r.name, 0, 4, 0.8, 4, 24, 13, TEXT)
				addLabel(ratingRow, string.format("%.1f", r.rating), 0.85, 0, 0.14, 4, 24, 13, ACCENT)
			end
		else
			local playersRow = addRow(40)
			addLabel(playersRow, "Joueurs sur le terrain", 0, 4, 0.95, 4, 28, 16, ACCENT)
			for _, p in ipairs(m.userXI) do
				local fatigue = math.floor(clamp(p.fatigue + (m.fatigueGain[p.id] or 0), 0, 100))
				local playerRow = addRow(32)
				addLabel(playerRow, p.name .. " (" .. POS_LABEL[p.position] .. ")", 0, 4, 0.7, 4, 24, 13, TEXT)
				addLabel(playerRow, "Fatigue " .. tostring(fatigue) .. "%", 0.75, 0, 0.2, 4, 24, 13, fatigue > 70 and DANGER or MUTED)
			end
		end
	end

	renderSeasonEnd = function()
		local r = state.review
		if not r then
			local row = addRow(60)
			addLabel(row, "Saison terminée.", 0, 4, 0.9, 10, 30, 16, MUTED)
			return
		end
		local row = addRow(180)
		addLabel(row, "Fin de saison " .. tostring(state.season), 0, 4, 0.95, 4, 34, 24, ACCENT)
		addLabel(row, "Tu termines " .. tostring(r.position) .. (r.position == 1 and "er" or "ème") .. " au championnat. Objectif : " .. state.objective.label .. " — " .. (r.success and "objectif atteint" or "objectif manqué"), 0, 4, 0.95, 44, 50, 15, TEXT)
		addLabel(row, "Prime de fin de saison : " .. fmt(r.prize), 0, 4, 0.95, 100, 28, 15, WARNING)
		addButton(row, "Commencer la saison " .. tostring(state.season + 1), 0.25, 0, 0.5, 136, 44, startNextSeason, true)
		for i, t in ipairs(r.table) do
			local standingRow = addRow(32)
			addLabel(standingRow, tostring(i) .. ". " .. t.name .. (t.id == 1 and " (toi)" or ""), 0, 4, 0.7, 4, 24, 13, t.id == 1 and ACCENT or TEXT)
			addLabel(standingRow, tostring(t.points) .. " pts", 0.8, 0, 0.18, 4, 24, 13, TEXT)
		end
	end

	refresh()
end

Players.PlayerAdded:Connect(createPlayerGUI)

for _, p in ipairs(Players:GetPlayers()) do
	createPlayerGUI(p)
end

