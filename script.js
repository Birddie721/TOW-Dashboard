
//Scoring per Matched Play Guide
//--------------------------------------
const THE_KING_IS_DEAD = 100;
const TROPHIES_OF_WAR = 50;
const BSB_DEAD = 50;

const BREAK_POINT = 500;

const DESTROY_ENEMY_BAGGABE_TRAIN = 250;
const CONTROL_BAGGAGE_TRAIN = 100;

const CONTROL_SPECIAL_FEATURE = 200;

const DOMINATION_CONTROL_QUARTER = 100;
const DOMINATION_DOUBLE_CONTESTED = 50;
const DOMINATION_UNCONTESTED = 100;

const CONTROL_STRATEGIC_LOCATION = 30;
//--------------------------------------

//Control play features
//--------------------------------------
let isPlayMode = false;
let currentTurn = 1;
let turnHalf = 'top'; // 'top' or 'bottom'
let general_is_dead = false;
let bsb_is_dead = false;
function createEmptyTurnObjectives() {
    return {
        1: { top: { me: 0, enemy: 0 }, bot: { me: 0, enemy: 0 } },
        2: { top: { me: 0, enemy: 0 }, bot: { me: 0, enemy: 0 } },
        3: { top: { me: 0, enemy: 0 }, bot: { me: 0, enemy: 0 } },
        4: { top: { me: 0, enemy: 0 }, bot: { me: 0, enemy: 0 } },
        5: { top: { me: 0, enemy: 0 }, bot: { me: 0, enemy: 0 } },
        6: { top: { me: 0, enemy: 0 }, bot: { me: 0, enemy: 0 } }
    };
}

let turnObjectives = createEmptyTurnObjectives();
let unitBattleStates = [];
//--------------------------------------

//Fix for units that can also be character mounts
const MOUNT_TO_UNIT_MAP = {
		"boar chariot": "orc boar chariot",
		"wolf chariot": "goblin wolf chariot"
	};
	
//fix for the great stag
const MOUNT_WEAPON_MAP = {
    "great stag": "mighty antlers"
};

//Used for Unit Strength
//--------------------------------------
const TROOP_TYPE_NAMES = {
	"RI": "Regular Infantry",
	"HI": "Heavy Infantry",
	"MI": "Monstrous Infantry",
	"Sw": "Swarm",
	"LCa": "Light Cavalry",
	"HCa": "Heavy Cavalry",
	"MCa": "Monstrous Cavalry",
	"WB": "War Beast",
	"MCr": "Monstrous Creature",
	"Be": "Behemoth",
	"WM": "War Machine",
	"LCh": "Light Chariot",
	"HCh": "Heavy Chariot"
};

const STRENGTH_MULTIPLIERS = {
	"RI": 1,
	"HI": 1,
	"MI": 3,
	"Sw": 3,
	"LCa": 2,
	"HCa": 2,
	"MCa": 3,
	"WB": 1,
	"LCh": 3,
	"HCh": 5
};
	
const RANK_AND_FILE_TYPES = ["RI", "HI", "MI", "LCa", "HCa", "MCa", "Sw", "WB"];
//--------------------------------------


const fileInput = document.getElementById('fileInput');
const loadingOverlay = document.getElementById('loadingOverlay');

//Gets unit information from Old World Builder
const RULES_URL = "https://raw.githubusercontent.com/nthiebes/old-world-builder/refs/heads/main/src/components/rules-index/rules-index-export.json";

fileInput.addEventListener('change', (e) => {
	const file = e.target.files[0];
	const reader = new FileReader();
	reader.onload = async (ev) => {
		try {
			const listData = JSON.parse(ev.target.result);
				await fetchAndDisplay(listData);
			} catch (e) {
				alert("Error: The file you uploaded isn't a valid OWB JSON export.");
			}
	};
	reader.readAsText(file);
});

async function fetchAndDisplay(listData) {
	loadingOverlay.style.display = 'flex';
	try {
		const response = await fetch(RULES_URL);
		const rulesMap = await response.json();
		renderUI(listData, rulesMap);
		} catch (e) {
			console.error("Fetch error:", e);
			alert("Could not load the rules index.");
		} finally {
			loadingOverlay.style.display = 'none';
		}
}
	
function calculateUnitPoints(unit) {
    const multiplier = unit.strength || 1;
    let unitTotal = (unit.points || 0) * multiplier;

    // Command upgrades & command magic items
    unit.command?.forEach(c => {
		if (!c.active) return;

		unitTotal += (c.points || 0);

		const cmdAddons = [
			...(c.equipment || []),
			...(c.armor || []),
			...(c.options || [])
		];

		cmdAddons.forEach(opt => {
			if (!opt || !opt.active) return;

			if (Array.isArray(opt.options) && opt.options.length > 0) {
				opt.options.forEach(subOpt => {
					if (subOpt && subOpt.active) {
						const subCost = subOpt.points || 0;
						unitTotal += subOpt.perModel ? (subCost * multiplier) : subCost;
					}
				});
			} else {
				const cost = opt.points || 0;
				unitTotal += opt.perModel ? (cost * multiplier) : cost;
			}
		});

		c.items?.forEach(group => {
			group.selected?.forEach(item => {
				unitTotal += (item.points || 0) * (item.amount || 1);
			});
			group.magic?.selected?.forEach(item => {
				unitTotal += (item.points || 0);
			});
		});

		c.magic?.selected?.forEach(m => {
			unitTotal += (m.points || 0);
		});
	});

	// Equipment, armor, and options (including nested sub-options)
	const addons = [
		...(unit.equipment || []),
		...(unit.armor || []),
		...(unit.options || [])
	];

    addons.forEach(opt => {
        const stackCount = opt.stackable ? (opt.stackableCount || 0) : 0;
        const isActive = Boolean(opt.active) || stackCount > 0;
        if (!isActive) return;

        const cost = opt.points || 0;
        if (opt.stackable) {
            unitTotal += cost * stackCount;
        } else {
            unitTotal += opt.perModel ? (cost * multiplier) : cost;
        }

        if (Array.isArray(opt.options) && opt.options.length > 0) {
            opt.options.forEach(subOpt => {
                if (subOpt && subOpt.active) {
                    const subCost = subOpt.points || 0;
                    unitTotal += subOpt.perModel ? (subCost * multiplier) : subCost;
                }
            });
        }
    });

    // Mounts
    unit.mounts?.forEach(m => {
        if (m.active) unitTotal += (m.points || 0);
    });

    // Magic items / gifts / traits
    unit.items?.forEach(group => {
        group.selected?.forEach(item => {
            if (!item) return;
            const qty = item.amount || 1;
            if (item.perModel && unit.strength) {
                const perModelRate = item.perModelPoints ?? item.points ?? 0;
                unitTotal += perModelRate * multiplier * qty;
            } else {
                unitTotal += (item.points || 0) * qty;
            }
        });
        group.magic?.selected?.forEach(item => {
            unitTotal += (item.points || 0);
        });
    });

	unitTotal += getActiveDetachments(unit).reduce((sum, d) => sum + getDetachmentPoints(d), 0);

    return unitTotal;
}

function calculateTotalPoints(data) {
	let total = 0;
	['characters', 'core', 'special', 'rare'].forEach(sec => {
		if (data[sec]) {
			data[sec].forEach(unit => {
				total += calculateUnitPoints(unit);
			});
		}
	});
	return total;
}

function calculateArmor(unit) {
	let baseSave = 7;
	let hasShield = false;
	let hasHandWeapon = false;
	let hasGreatWeapon = false;

	const gear = [
		...(unit.armor || []),
		...(unit.equipment || []),
		...(unit.options || [])
	].filter(i => i.active);

	gear.forEach(item => {
		const n = item.name_en.toLowerCase();
		if (n.includes('+')) baseSave = parseInt(n); 
		if (n.includes("light armour")) baseSave -= 1;
		else if (n.includes("heavy armour")) baseSave -= 2;
		else if (n.includes("full plate")) baseSave -= 3;
		if (n.includes("barding")) baseSave -= 1;
		if (n.includes("shield")) hasShield = true;
		if (n.includes("hand weapon")) hasHandWeapon = true;
		if (n.includes("great weapon") || n.includes("great hammer")) hasGreatWeapon = true;
	});
		
	const rules = [unit.specialRules?.name_en || ""];
	rules.forEach(item => {
		if (item.includes('armoured hide')) console.log("Armoured Hide Found");
		item.split(',').map(r => r.trim()).filter(r => r).forEach(rule => {
			if (rule.toLowerCase().includes('armoured hide')) {
				const av = rule.match(/\((\d+)\)/);
				const val = av ? Number(av[1]) : 0;
				baseSave -= val;
			}
		});
	});

	const saveShield = Math.max(2, baseSave - (hasShield ? 1 : 0));
	const saveGW = Math.max(2, baseSave);

	if (hasShield && hasGreatWeapon) {
		return { 
			value: `${saveShield}+/${saveGW}+`, 
			canParry: hasShield && hasHandWeapon, 
			note: `<div class="tactical-note">Shield vs Shoot. Combat: ${saveGW}+ (GW) or ${saveShield}+ (HW&S).</div>` 
		};
	}
	return { value: saveShield > 6 ? "-" : saveShield + "+", canParry: hasShield && hasHandWeapon, note: "" };
}

function renderUI(data, rulesMap) {
	const container = document.getElementById('unitContainer');
	const metaBox = document.getElementById('armyMeta');
	container.innerHTML = '';
	isPlayMode = false;
	currentTurn = 1;
	turnHalf = 'top';
	unitBattleStates = [];
	syncTurnDisplay();
	const playBtn = document.getElementById('playModeBtn');
	if (playBtn) {
		playBtn.classList.remove('hidden');
		playBtn.innerHTML = `<i class="fa-solid fa-swords"></i> <span>Enter Play Mode</span>`;
		playBtn.className = "bg-[#b59b6d] hover:bg-[#a08659] text-slate-900 px-5 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition flex items-center gap-2 shadow";
	}
	document.getElementById('playTrackerPanel')?.classList.add('hidden');
        
	const actualTotal = calculateTotalPoints(data);
	const maxPoints = data.points;
	const isOver = actualTotal > maxPoints;

	metaBox.className = `bg-white p-6 rounded-xl shadow-sm border sticky top-24 transition-all duration-300 ${isOver ? 'points-error-glow' : 'border-slate-200'}`;
        
	metaBox.innerHTML = `
		<h3 class="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Tactical Summary</h3>
		<div class="text-3xl serif-header font-black ${isOver ? 'text-red-600' : 'text-slate-800'}">${actualTotal} pts</div>
		<div class="text-[10px] font-bold uppercase tracking-widest ${isOver ? 'text-red-400' : 'text-slate-400'} mb-4">
			Limit: ${maxPoints} pts ${isOver ? '<br><span class="text-red-600 font-black">[OVER LIMIT]</span>' : ''}
		</div>
		<div class="text-xs uppercase font-bold text-[#b59b6d] tracking-widest">${data.army.replace(/-/g, ' ')}</div>
	`;

	const getRulesHtml = (rawRulesString) => {
		if (!rawRulesString) return "";
		return rawRulesString.split(',').map(r => r.trim()).filter(r => r).map(r => {
			// 1. Clean the raw string of trailing asterisks (e.g., "Aquatic**" -> "Aquatic")
			const cleanR = r.replace(/\*+$/, '');

			// 2. Keep display name mostly as-is (using cleaned version)
			const displayName = cleanR.replace(/\{([^}]*)\}/g, (match, p1) => {
				const capitalized = p1.charAt(0).toUpperCase() + p1.slice(1);
				return `(${capitalized})`;
			});

			// 3. Create the cleanKey for rulesMap lookup
			let cleanKey = cleanR
				.replace(/\(\d+\+?\)/g, '')   
				.replace(/[\{\}\(\)]/g, '')   
				.replace(/\s+/g, ' ')         
				.toLowerCase()
				.trim();

			const genericKey = cleanR.split(/[\{\(]/)[0].toLowerCase().trim();

			// 4. Special Case: Magic Levels
			let manualPath = null;
			if (/^level\s+\d+\s+wizard$/i.test(cleanKey)) {
				manualPath = "magic/levels-of-wizardry";
			}

			// Lookup: Use manualPath if found, otherwise check rulesMap
			const ruleUrl = manualPath || (rulesMap[cleanKey] || rulesMap[genericKey] || {}).url;

			return `
				<button onclick="openRule('${displayName.replace(/'/g, "\\'")}', '${ruleUrl || null}')" 
					class="text-[10px] bg-white px-2 py-0.5 rounded border border-slate-200 font-bold text-slate-500 hover:text-slate-900 transition shadow-sm whitespace-nowrap">
					${displayName}
				</button>`;
		}).join('');
	};

	const getStatsHtml = (targetEntry, targetName, armorObj, isMount = false, showAll = false) => {
		if (targetName.toLowerCase().includes("oathstone")) return "";
		if (!targetEntry || !targetEntry.stats) return `<div class="text-xs text-red-400 italic">Stats not found for ${targetName}</div>`;
		return targetEntry.stats
			.filter((s, index) => {
			// Always show the first profile (index 0)
			if (index === 0) return true;
			// Show subsequent profiles only if showAll is true
			return showAll;
        })
			.map(s => `
                <div class="mb-3">
                    <div class="text-[10px] font-black text-slate-400 uppercase mb-1 flex items-center gap-2">
                        ${s.Name || targetName} ${(!isMount && armorObj.canParry) ? `<span onclick="openRule('Parry', 'troop-types-in-detail/parry')" class="parry-badge">Parry</span>` : ''}
                    </div>
                    <div class="stat-grid">
                        ${['M','WS','BS','S','T','W','I','A','Ld'].map(k => `
                            <div class="stat-box"><span class="stat-label">${k}</span><span class="stat-val">${s[k] || '-'}</span></div>
                        `).join('')}
                        <div class="stat-box bg-blue-50/50"><span class="stat-label text-blue-400">SV</span><span class="stat-val text-blue-700">${isMount ? '-' : armorObj.value}</span></div>
                    </div>
                </div>
            `).join('');
	};

	['characters', 'core', 'special', 'rare'].forEach(sec => {
		if (!data[sec] || data[sec].length === 0) return;
		const sectionDiv = document.createElement('div');
		sectionDiv.className = "section-divider";
		sectionDiv.innerHTML = `<div class="section-line"></div><h3>${sec}</h3><div class="section-line"></div>`;
		container.appendChild(sectionDiv);

		data[sec].forEach(unit => {
			const rawName = unit.name_en || unit.name;
			const displayName = rawName.replace(/\{[^}]*\}/g, '').split('.')[0].trim();
                
			let lookupKey = rawName.toLowerCase()
				.replace(/\{|\}/g, '') // remove {en} etc
				.replace(/[\(\)]/g, '')     // remove parentheses for Cannon (Dwarfs) -> Cannon Dwarfs
				.replace(/\s+/g, ' ')      // normalize spaces
				.trim();

			let entry = rulesMap[lookupKey];
                
			if (!entry) {
				const fallbacks = [
					lookupKey.replace(/s$/, ''), // try singular
					displayName.toLowerCase(),   // try shortened name
					`${displayName.toLowerCase()} dwarfs` // manual suffix
				];
				for (let fb of fallbacks) {
					if (rulesMap[fb]) {
						entry = rulesMap[fb];
						break;
					}
				}
			}
				
			const troopTypeCode = entry ? entry.troopType : null;
			const troopTypeName = TROOP_TYPE_NAMES[troopTypeCode] || troopTypeCode || "Unknown Type";
				
			const isRankAndFile = RANK_AND_FILE_TYPES.includes(troopTypeCode);
				
				

			let mountEntry = null;
			let mountName = "";
			let finalMountRules = "";

			if (unit.mounts && Array.isArray(unit.mounts)) {
				const selectedMount = unit.mounts.find(m => m.active === true);
				if (selectedMount && !selectedMount.name_en.toLowerCase().includes("on foot")) {
					mountName = selectedMount.name_en.replace(/\{([^}]*)\}/g, '$1').split('.')[0].trim();
					const mountKey = mountName.toLowerCase().trim();
					mountEntry = rulesMap[mountKey];
					if (!mountEntry && MOUNT_TO_UNIT_MAP[mountKey]) {
						const mappedKey = MOUNT_TO_UNIT_MAP[mountKey];
						mountEntry = rulesMap[mappedKey];
					}
					const patch = MOUNT_PATCHES[mountKey];
					if (patch) {
						finalMountRules = patch.rules;
					} else if (mountEntry) {
						finalMountRules = mountEntry.specialRules?.name_en || mountEntry.specialRules || "";
					}
				}
			}

			const activeCommand = (unit.command || []).filter(c => c.active);
			const isChampion = activeCommand.some(c => {
				const name = c.name_en.toLowerCase();
				return !name.includes("musician") && !name.includes("standard bearer");
			});
			const commandList = activeCommand.map(c => c.name_en).join(", ");
			const armor = calculateArmor(unit);
			const commandGear = (unit.command || [])
				.filter(c => c.active)
				.flatMap(c => [
					...(c.equipment || []),
					...(c.armor || []),
					...(c.options || [])
				])
				.filter(i => i && i.active)
				.flatMap(i => {
					if (Array.isArray(i.options) && i.options.length > 0) {
						return i.options.filter(sub => sub && sub.active).map(sub => sub.name_en);
					}
					return [i.name_en];
				})
				.filter(Boolean);

				
			function formatUniqueGearList(names) {
				const seen = new Set();
				const result = [];

				names.forEach(raw => {
					if (!raw) return;
					const display = String(raw).trim();
					if (!display) return;

					// Normalize case, punctuation/spacing, and trailing 's' so "Crossbows" matches "crossbow"
					const key = display
						.toLowerCase()
						.replace(/\{[^}]*\}/g, "")
						.replace(/\s+/g, " ")
						.trim()
						.replace(/s$/, "");

					if (!seen.has(key)) {
						seen.add(key);
						result.push(display);
					}
				});

				return result.join(", ");
			}
			const isGearActive = (i) => Boolean(i && i.active) || (Boolean(i && i.stackable) && (i.stackableCount || 0) > 0);

			const NON_GEAR_OPTION_NAMES = new Set(["formation", "mark of chaos", "wizard", "chaotic cult"]);

			const unitGear = [
				...(unit.equipment || []),
				...(unit.armor || []),
				...(unit.options || []).filter(opt => {
					const cleanName = (opt?.name_en || "").toLowerCase().trim();
					return !NON_GEAR_OPTION_NAMES.has(cleanName);
				})
			]
				.filter(isGearActive)
				.map(i => {
					if (!i.name_en) return "";
						return i.stackable ? `${i.name_en} x${i.stackableCount || 0}` : i.name_en;
				})
				.filter(Boolean);

			const equip = formatUniqueGearList([...unitGear, ...commandGear]);

			let magicItemsList = [];
			if (unit.items && Array.isArray(unit.items)) {
				unit.items.forEach(cat => { 
					if (cat.selected) magicItemsList = [...magicItemsList, ...cat.selected]; 
				});
			}
			unit.command?.forEach(c => {
				if (c.active && c.magic && c.magic.selected) {
					magicItemsList = [...magicItemsList, ...c.magic.selected];
				}
			});

			const groupedMagicItems = new Map();

			magicItemsList.forEach(item => {
				if (!item) return;
				const label = item.name_en || item.name || "";
				if (!label) return;

				const key = (item.name || label).toLowerCase().trim();
				const qty = Number(item.amount) > 0 ? Number(item.amount) : 1;

				if (groupedMagicItems.has(key)) {
					groupedMagicItems.get(key).qty += qty;
				} else {
					groupedMagicItems.set(key, { item, label, key, qty });
				}
			});

			const magicHtml = Array.from(groupedMagicItems.values()).map(({ item, label, key, qty }) => {
				const safeLabel = String(label).replace(/\\/g, "\\\\").replace(/'/g, "\\'");
				const slug = key.replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
				const itemUrl = rulesMap[key] ? rulesMap[key].url : `magic-item/${slug}`;
				const qtySuffix = qty > 1 ? ` <span class="text-slate-500 font-normal">x${qty}</span>` : "";
				return `<button onclick="openRule('${safeLabel}', '${itemUrl}')" class="underline decoration-dotted hover:text-[#b59b6d] font-bold">${label}${qtySuffix}</button>`;
			}).join(', ');
				
			const showFullProfiles = !isRankAndFile || activeCommand.some(c => {
				const name = c.name_en.toLowerCase();
				return !name.includes("musician") && !name.includes("standard bearer");
			});

			const unitStatsHtml = getStatsHtml(entry, displayName, armor, false, showFullProfiles);
			const mainMonsterWeapons = getMonsterWeaponsHtml(displayName, rulesMap);
			const unitWeaponsHtml = getUnitWeaponsHtml(unit, rulesMap);
				
			let rulesArray = [unit.specialRules?.name_en || ""];
				
				


			if (unit.options) {
				unit.options.forEach(opt => {
					if (opt.active) {
						const optName = (opt.name_en || "").trim();
						if (optName && optName.toLowerCase() !== "none") {
							rulesArray.push(optName);
						}
						if (Array.isArray(opt.options)) {
							opt.options.forEach(subOpt => {
								const subName = (subOpt.name_en || "").trim();
								if (subOpt.active && subName && subName.toLowerCase() !== "none") {
									rulesArray.push(subName);
								}
							});
						}
					}
				});
			}
				
			if (unit.activeLore) {
				const formattedLore = String(unit.activeLore)
					.replace(/[-_]+/g, " ")
					.trim()
					.replace(/\b\w/g, ch => ch.toUpperCase());

				if (formattedLore) {
					rulesArray.push(formattedLore);
				}
			}

				
			const combinedRulesString = rulesArray.filter(r => r).join(', ');
			const unitRulesHtml = getRulesHtml(combinedRulesString);
                
			let mountBlockHtml = "";
			if (mountEntry) {
				const mountRulesHtml = getRulesHtml(finalMountRules);
                    
				const mountStatsContent = getStatsHtml(mountEntry, mountName, armor, true, true);


				const baseMountWeapons = getMonsterWeaponsHtml(mountName, rulesMap);
				const mountWeaponProfile = getMountWeaponHtml(mountName, rulesMap);

				mountBlockHtml = `
					<div class="mt-4 pt-4 border-t-2 border-dashed border-slate-200">
					<div class="text-[10px] font-bold text-[#b59b6d] uppercase mb-2 tracking-widest">Mount: ${mountName}</div>
						${mountStatsContent}
						<div class="flex flex-wrap gap-1 mt-2">${mountRulesHtml}</div>
						${baseMountWeapons}
						${mountWeaponProfile}
					</div>`;
			}
			
			const activeDetachments = getActiveDetachments(unit);
			const detachmentsHtml = activeDetachments.length
				? `
					<div class="mt-4 pt-3 border-t-2 border-dashed border-slate-200">
						<div class="text-[10px] font-bold text-[#b59b6d] uppercase mb-2 tracking-widest">Detachments</div>
						<div class="space-y-2">
							${activeDetachments.map(det => {
								const detName = det.name_en || det.name || "Detachment";
								const detPts = getDetachmentPoints(det);
								const detCount = det.strength || det.count || det.minDetachmentSize || 1;
								const detEquip = (det.equipment || [])
									.filter(eq => eq && eq.active && eq.name_en)
									.map(eq => eq.name_en)
									.join(", ");
								const detRulesHtml = getRulesHtml(det.specialRules?.name_en || "");
								return `
									<div class="bg-slate-50/70 rounded-lg p-2.5 border border-slate-100">
										<div class="flex items-center justify-between gap-2">
											<span class="text-xs font-black text-slate-800">${detName} <span class="text-[11px] font-bold text-slate-400">(${detCount})</span></span>
											<span class="text-xs font-black text-[#b59b6d]">${detPts} pts</span>
										</div>
										${detEquip ? `<div class="text-[11px] text-slate-600 mt-1"><strong>Equipment:</strong> ${detEquip}</div>` : ""}
										${detRulesHtml ? `<div class="flex flex-wrap gap-1 mt-2">${detRulesHtml}</div>` : ""}
									</div>
								`;
							}).join("")}
						</div>
					</div>
				`
				: "";

			const multiplier = unit.strength || 1;
			const unitTotalPoints = calculateUnitPoints(unit);
				
			let usmultiplier = STRENGTH_MULTIPLIERS[troopTypeCode] || 1;
			if (troopTypeCode === "BE" || troopTypeCode === "MB") {
				const startingWounds = entry?.stats?.[0]?.W;
				usmultiplier = parseInt(startingWounds) || 1; 
			}
			const calculatedUnitStrength = (unit.strength || 1) * usmultiplier;
				
			const unitIdx = unitBattleStates.length;
			const woundsPerModel = parseInt(entry?.stats?.[0]?.W, 10) || 1;
			const startingTotalWounds = (unit.strength || 1) * woundsPerModel;
			const isFirstCharacter = sec === 'characters' && !unitBattleStates.some(u => u.section === 'characters');
			const isUnitGeneral = detectIsGeneral(unit, sec, isFirstCharacter);

			unitBattleStates.push({
				id: unitIdx,
				name: displayName,
				section: sec,
				points: unitTotalPoints,
				maxWounds: startingTotalWounds,
				currentWounds: startingTotalWounds,
				fleeing: false,
				isGeneral: isUnitGeneral,
				hasBsb: detectHasBsb(unit)
			});
				
			const card = document.createElement('div');
			card.id = `unit-card-${unitIdx}`;
			card.className = "unit-card shadow-sm mb-4";
			card.innerHTML = `
				<div class="unit-header-block">
					<div>
						<div class="flex items-center gap-3 flex-wrap">
							<button onclick="openRule('${displayName}', '${entry ? entry.url : null}')" class="serif-header text-3xl font-black text-slate-800 hover:text-[#b59b6d] text-left leading-none">${displayName}</button>
							<span id="unit-status-badge-${unitIdx}" class="hidden text-[10px] font-black uppercase px-2 py-0.5 rounded"></span>
						</div>
						<div class="flex items-center gap-3 mt-1 flex-wrap">
							<div class="text-xs font-bold text-slate-400">${unit.strength || 1} Models</div>
							<div class="h-3 w-[1px] bg-slate-300"></div>
							<div class="text-xs font-bold text-indigo-500">${troopTypeName}</div>
							<div class="h-3 w-[1px] bg-slate-300"></div>
							<div class="text-xs font-bold text-slate-600">Unit Strength: ${calculatedUnitStrength}</div>
							<div class="h-3 w-[1px] bg-slate-300"></div>
							<div class="text-xs font-black text-[#b59b6d]">${unitTotalPoints} pts</div>
						</div>
					</div>
					<div class="text-right unit-details-row max-w-[50%]">
						${commandList ? `<div><strong>Command:</strong> ${commandList}</div>` : ''}
						<div><strong>Equipment:</strong> ${equip || 'None'}</div>
						${magicHtml ? `<div><strong>Magic Items:</strong> ${magicHtml}</div>` : ''}
					</div>
				</div>

				<!-- Play Mode Wounds & Fleeing Bar (Hidden until Play Mode is active) -->
				<div class="play-mode-controls hidden mb-3 p-2.5 bg-white/80 rounded-lg border border-slate-200 flex flex-wrap items-center justify-between gap-3">
					<div class="flex items-center gap-2">
						<span class="text-[10px] font-black text-slate-500 uppercase tracking-wider">Wounds:</span>
						<button onclick="adjustUnitWounds(${unitIdx}, -1)" class="w-7 h-7 rounded bg-slate-200 hover:bg-red-100 hover:text-red-700 font-black text-sm transition">-</button>
						<span id="unit-wounds-display-${unitIdx}" class="text-sm font-black text-slate-800 px-2">${startingTotalWounds} / ${startingTotalWounds}</span>
						<button onclick="adjustUnitWounds(${unitIdx}, 1)" class="w-7 h-7 rounded bg-slate-200 hover:bg-emerald-100 hover:text-emerald-700 font-black text-sm transition">+</button>
					</div>

					<label class="inline-flex items-center gap-2 cursor-pointer select-none">
						<input type="checkbox" id="unit-fleeing-${unitIdx}" onchange="toggleUnitFleeing(${unitIdx}, this.checked)" class="w-4 h-4 accent-red-600 rounded">
						<span class="text-xs font-black uppercase tracking-wider text-red-700">Fleeing</span>
					</label>
				</div>

				<div class="unit-body-content">
					${unitStatsHtml}
					<div class="flex flex-wrap gap-1 mt-2">${unitRulesHtml}</div>
					${mainMonsterWeapons}
					${unitWeaponsHtml}
					${mountBlockHtml}
					${detachmentsHtml}
					${armor.note ? `<div class="mt-2 text-xs italic text-slate-500">${armor.note}</div>` : ''}
				</div>
			`;
				container.appendChild(card);
		});
	});
}

function openRule(displayName, directPath) {
	document.getElementById('drawerTitle').innerText = displayName;
	document.getElementById('drawerLoader').style.display = 'flex';
	let finalPath = (directPath && directPath !== "null") ? directPath : `special-rules/${displayName.toLowerCase().replace(/\s+/g, '-')}`;
	document.getElementById('ruleFrame').src = "https://tow.whfb.app/" + finalPath.replace(/^\//, ''); 
	document.getElementById('ruleDrawer').classList.add('open');
	document.getElementById('drawerOverlay').classList.add('open');
	document.getElementById('ruleFrame').onload = () => { document.getElementById('drawerLoader').style.display = 'none'; };
}

function closeDrawer() { 
	document.getElementById('ruleDrawer').classList.remove('open'); 
	document.getElementById('drawerOverlay').classList.remove('open'); 
	document.getElementById('ruleFrame').src = ""; 
}
	
function getMonsterWeaponsHtml(targetName, rulesMap) {
    if (typeof MONSTERS === "undefined" || typeof MONSTER_ATTACKS === "undefined") return "";

    const lowerName = targetName.toLowerCase().trim();
    const weaponKeys = MONSTERS[lowerName];

    if (!weaponKeys) return "";

    const rows = weaponKeys.map(wKey => {
        const stats = MONSTER_ATTACKS[wKey];
        if (!stats) return "";

        const displayAttackName = wKey.replace(/\b\w/g, ch => ch.toUpperCase());
        const safeName = displayAttackName.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
        const ruleUrl = findRuleUrl(rulesMap, wKey, displayAttackName);

        const nameHtml = ruleUrl
            ? `<span onclick="openRule('${safeName}', '${ruleUrl}')" class="cursor-pointer hover:text-[#b59b6d] transition">${displayAttackName}</span>`
            : displayAttackName;

        return `
            <tr class="border-b border-slate-100 last:border-0 text-[10px]">
                <td class="py-1 font-bold text-slate-700">${nameHtml}</td>
                <td class="py-1 text-center text-slate-500">${stats.R}</td>
                <td class="py-1 text-center font-bold text-slate-700">${stats.S}</td>
                <td class="py-1 text-center text-slate-500">${stats.AP}</td>
                <td class="py-1 text-right italic text-slate-400 leading-tight">${stats.rules || '-'}</td>
            </tr>
        `;
    }).join('');

    return `
        <div class="mt-3 bg-slate-50/50 rounded-lg p-2 border border-slate-100">
            <div class="text-[9px] font-black text-slate-400 uppercase tracking-tighter mb-1">Natural Weapons</div>
            <table class="w-full">
                <thead>
                    <tr class="text-[9px] text-slate-400 uppercase text-left border-b border-slate-200">
                        <th class="pb-1">Weapon</th>
                        <th class="pb-1 text-center">R</th>
                        <th class="pb-1 text-center">S</th>
                        <th class="pb-1 text-center">AP</th>
                        <th class="pb-1 text-right">Special Rules</th>
                    </tr>
                </thead>
                <tbody>${rows}</tbody>
            </table>
        </div>
    `;
}
	
function normalizeWeaponLookup(rawName) {
    return rawName
        .toLowerCase()
        .replace(/\{[^}]*\}/g, "")
        .replace(/\([^)]*\)/g, "")
        .replace(/\s+/g, " ")
        .trim();
}

function isIgnoredWeaponString(name) {
    return (
        name.includes("hand weapon") ||
        name.includes("claws") ||
        name.includes("fangs") ||
        name.includes("appendages") ||
        name.includes("shield") ||
        name.includes("armour") ||
        name.includes("armor") ||
        name.includes("barding")
    );
}

function getWeaponCandidates(rawName) {
    const cleaned = normalizeWeaponLookup(rawName);
    if (!cleaned || isIgnoredWeaponString(cleaned)) return [];

    const candidates = new Set([cleaned]);

    // Handle common plural -> singular forms ("lances" -> "lance", "great weapons" -> "great weapon")
    if (cleaned.endsWith("ies")) {
        candidates.add(cleaned.slice(0, -3) + "y");
    } else if (cleaned.endsWith("es")) {
        candidates.add(cleaned.slice(0, -2));
        candidates.add(cleaned.slice(0, -1));
    } else if (cleaned.endsWith("s")) {
        candidates.add(cleaned.slice(0, -1));
    }

    // Also try singularizing individual words (e.g., "great weapons" -> "great weapon")
    const singularWords = cleaned
        .split(" ")
        .map(word => (word.length > 3 && word.endsWith("s") ? word.slice(0, -1) : word))
        .join(" ");
    candidates.add(singularWords);

    return Array.from(candidates);
}

function getUnitWeaponsHtml(unit, rulesMap) {
    if (typeof WEAPONS === "undefined" || !WEAPONS) return "";

    const commandSources = (unit.command || [])
        .filter(c => c && c.active)
        .flatMap(c => [
            ...(c.equipment || []),
            ...(c.armor || []),
            ...(c.options || [])
        ]);

    const isWeaponSourceActive = (item) =>
        Boolean(item && item.active) || (Boolean(item && item.stackable) && (item.stackableCount || 0) > 0);

    const activeSources = [
        ...(unit.equipment || []),
        ...(unit.armor || []),
        ...(unit.options || []),
        ...commandSources
    ].filter(isWeaponSourceActive);

    const rawEntries = [];
    activeSources.forEach(item => {
        if (Array.isArray(item.options) && item.options.length > 0) {
            item.options.forEach(sub => {
                if (sub && sub.active && sub.name_en) {
                    rawEntries.push(sub.name_en);
                }
            });
        } else if (item.name_en) {
            rawEntries.push(item.name_en);
        }
    });

    const magicWeaponSelections = [];
    (unit.items || []).forEach(group => {
        if (Array.isArray(group.selected)) {
            magicWeaponSelections.push(...group.selected);
        }
        if (Array.isArray(group.magic?.selected)) {
            magicWeaponSelections.push(...group.magic.selected);
        }
    });
    (unit.command || []).forEach(c => {
        if (c && c.active) {
            if (Array.isArray(c.magic?.selected)) {
                magicWeaponSelections.push(...c.magic.selected);
            }
            (c.items || []).forEach(group => {
                if (Array.isArray(group.selected)) {
                    magicWeaponSelections.push(...group.selected);
                }
                if (Array.isArray(group.magic?.selected)) {
                    magicWeaponSelections.push(...group.magic.selected);
                }
            });
        }
    });

    magicWeaponSelections.forEach(mItem => {
        if (!mItem) return;
        const isMagicWeapon = mItem.type === "weapon" ||
            Boolean(WEAPONS[(mItem.name || mItem.name_en || "").toLowerCase().trim()]);
        if (isMagicWeapon) {
            const label = mItem.name_en || mItem.name;
            if (label) rawEntries.push(label);
        }
    });

    const matchedWeapons = new Map();

    rawEntries.forEach(entry => {
        entry.split(",").forEach(part => {
            const candidates = getWeaponCandidates(part);
            for (const key of candidates) {
                if (WEAPONS[key]) {
                    matchedWeapons.set(key, { key, weapon: WEAPONS[key] });
                    break;
                }
            }
        });
    });

    if (matchedWeapons.size === 0) return "";

    const rows = Array.from(matchedWeapons.values())
        .map(({ key, weapon }) => weaponToRowsHtml(weapon, key, rulesMap))
        .join("");

    return renderWeaponTableHtml("Weapon Profiles", rows);
}

function renderWeaponTableHtml(title, bodyRowsHtml) {
    return `
        <div class="mt-3 bg-slate-50/50 rounded-lg p-2 border border-slate-100">
            <div class="text-[9px] font-black text-slate-400 uppercase tracking-tighter mb-1.5">${title}</div>
            <table class="w-full border-collapse block sm:table">
                <thead class="hidden sm:table-header-group">
                    <tr class="text-[9px] text-slate-400 uppercase text-left border-b border-slate-200">
                        <th class="pb-1 pr-2">Weapon</th>
                        <th class="pb-1 px-1 text-center w-16">R</th>
                        <th class="pb-1 px-1 text-center w-14">S</th>
                        <th class="pb-1 px-1 text-center w-14">AP</th>
                        <th class="pb-1 pl-2 text-right">Special Rules</th>
                    </tr>
                </thead>
                <tbody class="block sm:table-row-group">${bodyRowsHtml}</tbody>
            </table>
        </div>
    `;
}

function getMountWeaponHtml(mountName, rulesMap) {
    if (!mountName || typeof WEAPONS === "undefined" || !WEAPONS) return "";

    const cleanMountName = mountName
        .replace(/\{([^}]*)\}/g, "$1")
        .split(".")[0]
        .toLowerCase()
        .trim();

    const weaponKey = MOUNT_WEAPON_MAP[cleanMountName];
    if (!weaponKey) return "";

    const w = WEAPONS[weaponKey];
    if (!w) return "";

    return `
        <div class="mt-3 bg-slate-50/50 rounded-lg p-2 border border-slate-100">
            <div class="text-[9px] font-black text-slate-400 uppercase tracking-tighter mb-1">Weapon Profiles</div>
            <table class="w-full table-fixed">
                <thead>
                    <tr class="text-[9px] text-slate-400 uppercase text-left border-b border-slate-200">
                        <th class="pb-1 w-28">Weapon</th>
                        <th class="pb-1 w-16 text-center">R</th>
                        <th class="pb-1 w-14 text-center">S</th>
                        <th class="pb-1 w-14 text-center">AP</th>
                        <th class="pb-1 text-right">Special Rules</th>
                    </tr>
                </thead>
                <tbody>${weaponToRowsHtml(w, weaponKey, rulesMap)}</tbody>
            </table>
        </div>
    `;
}

function weaponToRowsHtml(w, weaponKey, rulesMap) {
    if (!w) return "";

    const ruleUrl = findRuleUrl(rulesMap, weaponKey, w.name);
    const safeName = String(w.name).replace(/\\/g, "\\\\").replace(/'/g, "\\'");

    const nameHtml = ruleUrl
        ? `<span onclick="openRule('${safeName}', '${ruleUrl}')" class="cursor-pointer hover:text-[#b59b6d] transition">${w.name}</span>`
        : w.name;

    const profileList = Array.isArray(w.profiles) && w.profiles.length > 0
        ? w.profiles
        : [{ mode: "", R: w.R, S: w.S, AP: w.AP, rules: w.rules }];

    const isMulti = profileList.length > 1;

    return profileList.map((p, idx) => {
        const label = isMulti && p.mode
            ? `${nameHtml} <span class="text-[9px] font-normal text-slate-400">(${p.mode})</span>`
            : nameHtml;

        const rowBorder = isMulti && idx < profileList.length - 1
            ? "border-b border-slate-100/80"
            : "border-b border-slate-200/80 sm:border-slate-100 last:border-0";

        return `
            <tr class="${rowBorder} text-[10px] block sm:table-row py-1.5 sm:py-0 align-top">
                <td class="sm:py-1.5 sm:pr-2 font-bold text-slate-700 block sm:table-cell">${label}</td>
                <td class="sm:py-1.5 sm:px-1 text-left sm:text-center text-slate-500 inline-block sm:table-cell mr-3 sm:mr-0">
                    <span class="sm:hidden font-bold text-slate-400 uppercase mr-0.5">R:</span>${p.R ?? "-"}
                </td>
                <td class="sm:py-1.5 sm:px-1 text-left sm:text-center font-bold text-slate-700 inline-block sm:table-cell mr-3 sm:mr-0">
                    <span class="sm:hidden font-normal text-slate-400 uppercase mr-0.5">S:</span>${p.S ?? "-"}
                </td>
                <td class="sm:py-1.5 sm:px-1 text-left sm:text-center text-slate-500 inline-block sm:table-cell mr-3 sm:mr-0">
                    <span class="sm:hidden font-normal text-slate-400 uppercase mr-0.5">AP:</span>${p.AP ?? "-"}
                </td>
                <td class="sm:py-1.5 sm:pl-2 text-left sm:text-right italic text-slate-400 leading-snug block sm:table-cell mt-0.5 sm:mt-0">${p.rules || "-"}</td>
            </tr>
        `;
    }).join("");
}

function findRuleUrl(rulesMap, ...names) {
    if (!rulesMap) return null;

    for (const raw of names) {
        if (!raw) continue;
        const base = String(raw)
            .toLowerCase()
            .replace(/\{[^}]*\}/g, "")
            .replace(/\([^)]*\)/g, "")
            .replace(/\s+/g, " ")
            .trim();

        const candidates = [
            base,
            base.replace(/s$/, ""),
            base.replace(/es$/, "")
        ];

        for (const key of candidates) {
            if (rulesMap[key]?.url) {
                return rulesMap[key].url;
            }
        }
    }
    return null;
}


function togglePlayMode() {
    isPlayMode = !isPlayMode;
    const btn = document.getElementById('playModeBtn');
    const trackerPanel = document.getElementById('playTrackerPanel');
    const unitControls = document.querySelectorAll('.play-mode-controls');

    if (isPlayMode) {
        btn.innerHTML = `<i class="fa-solid fa-pen-ruler"></i> <span>Exit Play Mode</span>`;
        btn.className = "bg-emerald-500 hover:bg-emerald-600 text-slate-950 px-5 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition flex items-center gap-2 shadow";
        trackerPanel.classList.remove('hidden');
        unitControls.forEach(el => el.classList.remove('hidden'));
        renderTurnObjectives();
        updateLiveScores();
    } else {
        btn.innerHTML = `<i class="fa-solid fa-swords"></i> <span>Enter Play Mode</span>`;
        btn.className = "bg-[#b59b6d] hover:bg-[#a08659] text-slate-900 px-5 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition flex items-center gap-2 shadow";
        trackerPanel.classList.add('hidden');
        unitControls.forEach(el => el.classList.add('hidden'));
    }
}

function adjustUnitWounds(unitIdx, delta) {
    const state = unitBattleStates[unitIdx];
    if (!state) return;

    state.currentWounds = Math.max(0, Math.min(state.maxWounds, state.currentWounds + delta));
    document.getElementById(`unit-wounds-display-${unitIdx}`).innerText = `${state.currentWounds} / ${state.maxWounds}`;
    updateUnitVisualState(unitIdx);
    syncLeadershipDeadStates();
    updateLiveScores();
}

function toggleUnitFleeing(unitIdx, isFleeing) {
    const state = unitBattleStates[unitIdx];
    if (!state) return;

    state.fleeing = isFleeing;
    updateUnitVisualState(unitIdx);
    updateLiveScores();
}

function updateUnitVisualState(unitIdx) {
    const state = unitBattleStates[unitIdx];
    const card = document.getElementById(`unit-card-${unitIdx}`);
    const badge = document.getElementById(`unit-status-badge-${unitIdx}`);
    if (!state || !card || !badge) return;

    const isDead = state.currentWounds === 0;

    card.classList.toggle('unit-dead', isDead);
    card.classList.toggle('unit-fleeing', !isDead && state.fleeing);

    if (isDead) {
        badge.classList.remove('hidden');
        badge.className = "text-[10px] font-black uppercase px-2 py-0.5 rounded bg-slate-700 text-white";
        badge.innerText = "Destroyed (0 Wounds)";
    } else if (state.fleeing) {
        badge.classList.remove('hidden');
        badge.className = "text-[10px] font-black uppercase px-2 py-0.5 rounded bg-red-600 text-white";
        badge.innerText = "Fleeing";
    } else {
        badge.classList.add('hidden');
    }
}

function toggleTopBottom() {
    turnHalf = turnHalf === 'top' ? 'bottom' : 'top';
    syncTurnDisplay();
}

function changeTurn(delta) {
    if (delta > 0) {
        if (turnHalf === 'top') {
            turnHalf = 'bottom';
        } else if (currentTurn < 6) {
            currentTurn += 1;
            turnHalf = 'top';
        }
    } else if (delta < 0) {
        if (turnHalf === 'bottom') {
            turnHalf = 'top';
        } else if (currentTurn > 1) {
            currentTurn -= 1;
            turnHalf = 'bottom';
        }
    }
    syncTurnDisplay();
}

function selectTurnPhase(turn, half) {
    currentTurn = turn;
    turnHalf = half;
    syncTurnDisplay();
}

function syncTurnDisplay() {
    const labelEl = document.getElementById('activeTurnPhaseLabel');
    const toggleBtn = document.getElementById('topBottomToggleBtn');

    if (labelEl) {
        labelEl.innerText = `Turn ${currentTurn}`;
    }

    if (toggleBtn) {
        toggleBtn.innerText = turnHalf === 'top' ? 'Top' : 'Bot';
        toggleBtn.className = turnHalf === 'top'
            ? "text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-amber-100 text-amber-900 hover:bg-amber-200 transition"
            : "text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-slate-200 text-slate-800 hover:bg-slate-300 transition";
    }

    renderTurnObjectives();
}

function setTurnObjective(turn, half, side, val) {
    if (!turnObjectives[turn] || !turnObjectives[turn][half]) return;
    turnObjectives[turn][half][side] = Math.max(0, parseInt(val, 10) || 0);
    updateLiveScores();
}

// Calculates Battle Points conceded by your army (Dead = 100%, Fleeing = 50%, Below 25% Wounds = 50%)
function calculateConcededBattlePoints() {
    let conceded = 0;
    unitBattleStates.forEach(u => {
        if (u.currentWounds === 0) {
            conceded += u.points;
        } else if (u.fleeing || (u.currentWounds / u.maxWounds) <= 0.25) {
            conceded += Math.ceil(u.points * 0.5);
        }
    });
    return conceded;
}

function getTurnObjectivesTotals() {
    let me = 0;
    let enemy = 0;
    Object.values(turnObjectives).forEach(t => {
        me += (t.top?.me || 0) + (t.bot?.me || 0);
        enemy += (t.top?.enemy || 0) + (t.bot?.enemy || 0);
    });
    return { me, enemy };
}

function renderTurnObjectives() {
    const list = document.getElementById('turnObjectivesList');
    if (!list) return;

    list.innerHTML = [1, 2, 3, 4, 5, 6].map(t => {
        const isCurrentTurn = t === currentTurn;
        const isTopActive = isCurrentTurn && turnHalf === 'top';
        const isBotActive = isCurrentTurn && turnHalf === 'bottom';

        return `
            <div class="rounded-lg p-1.5 space-y-1 ${isCurrentTurn ? 'bg-amber-50/70 border border-[#b59b6d]' : 'bg-slate-50 border border-slate-100'}">
                <div class="flex items-center justify-between px-1.5 py-0.5 rounded ${isTopActive ? 'bg-amber-100/80' : ''}">
                    <button type="button" onclick="selectTurnPhase(${t}, 'top')"
                        class="text-[10px] font-black px-1.5 py-0.5 rounded transition ${isTopActive ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-200/70'}">
                        T${t} Top
                    </button>
                    <div class="flex items-center gap-1 shrink-0">
                        <input type="number" min="0" value="${turnObjectives[t].top.me}"
                            onchange="setTurnObjective(${t}, 'top', 'me', this.value)"
                            aria-label="Your Turn ${t} Top objective points"
                            class="w-11 text-center text-xs font-bold border border-slate-200 rounded py-0.5 bg-white">
                        <span class="text-slate-300 text-xs">/</span>
                        <input type="number" min="0" value="${turnObjectives[t].top.enemy}"
                            onchange="setTurnObjective(${t}, 'top', 'enemy', this.value)"
                            aria-label="Opponent Turn ${t} Top objective points"
                            class="w-11 text-center text-xs font-bold border border-slate-200 rounded py-0.5 bg-white">
                    </div>
                </div>

                <div class="flex items-center justify-between px-1.5 py-0.5 rounded ${isBotActive ? 'bg-slate-200/80' : ''}">
                    <button type="button" onclick="selectTurnPhase(${t}, 'bottom')"
                        class="text-[10px] font-black px-1.5 py-0.5 rounded transition ${isBotActive ? 'bg-slate-900 text-white' : 'text-slate-500 hover:bg-slate-200/70'}">
                        T${t} Bot
                    </button>
                    <div class="flex items-center gap-1 shrink-0">
                        <input type="number" min="0" value="${turnObjectives[t].bot.me}"
                            onchange="setTurnObjective(${t}, 'bot', 'me', this.value)"
                            aria-label="Your Turn ${t} Bot objective points"
                            class="w-11 text-center text-xs font-bold border border-slate-200 rounded py-0.5 bg-white">
                        <span class="text-slate-300 text-xs">/</span>
                        <input type="number" min="0" value="${turnObjectives[t].bot.enemy}"
                            onchange="setTurnObjective(${t}, 'bot', 'enemy', this.value)"
                            aria-label="Opponent Turn ${t} Bot objective points"
                            class="w-11 text-center text-xs font-bold border border-slate-200 rounded py-0.5 bg-white">
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function updateLiveScores() {
    const myBP = Math.max(0, parseInt(document.getElementById('enemyKilledInput')?.value, 10) || 0);
    const enemyBP = calculateConcededBattlePoints();
    const turnObj = getTurnObjectivesTotals();

    document.getElementById('liveMyScore').innerText = myBP + (turnObj.me * CONTROL_STRATEGIC_LOCATION);
    document.getElementById('liveEnemyScore').innerText = enemyBP + (turnObj.enemy * CONTROL_STRATEGIC_LOCATION);
}

function openEndGameModal() {
    const myBP = Math.max(0, parseInt(document.getElementById('enemyKilledInput')?.value, 10) || 0);
    const enemyBP = calculateConcededBattlePoints();
    const turnObj = getTurnObjectivesTotals();

    document.getElementById('recapMyBP').value = myBP;
    document.getElementById('recapEnemyBP').value = enemyBP;

    // Uses the scenario constants already defined at the top of script.js
    const objectivesConfig = [
        { id: 'turn_obj', label: 'Strategic Locations (Turns 1–6)', pts: CONTROL_STRATEGIC_LOCATION, defaultMe: turnObj.me, defaultEnemy: turnObj.enemy, isRawPts: false },
        { id: 'king_dead', label: 'The King is Dead (Enemy General Slain)', pts: THE_KING_IS_DEAD, defaultMe: 0, defaultEnemy: general_is_dead ? 1 : 0 },
        { id: 'bsb_dead', label: 'Battle Standard Bearer Slain', pts: BSB_DEAD, defaultMe: 0, defaultEnemy: bsb_is_dead ? 1 : 0 },
        { id: 'trophies', label: 'Trophies of War (Standards Captured)', pts: TROPHIES_OF_WAR },
        { id: 'destroy_baggage', label: 'Destroy Enemy Baggage Train', pts: DESTROY_ENEMY_BAGGABE_TRAIN },
        { id: 'control_baggage', label: 'Control Baggage Train', pts: CONTROL_BAGGAGE_TRAIN },
        { id: 'special_feature', label: 'Control Special Feature', pts: CONTROL_SPECIAL_FEATURE },
        { id: 'dom_quarter', label: 'Domination: Control Table Quarter', pts: DOMINATION_CONTROL_QUARTER },
        { id: 'dom_double', label: 'Domination: Double Contested', pts: DOMINATION_DOUBLE_CONTESTED },
        { id: 'dom_uncontested', label: 'Domination: Uncontested', pts: DOMINATION_UNCONTESTED },
		{ id: 'break_point', label: 'Break Point Achieved', pts: BREAK_POINT }
    ];

    const tbody = document.getElementById('recapObjectivesBody');
    tbody.innerHTML = objectivesConfig.map(obj => `
        <tr>
            <td class="p-3 font-bold text-slate-700">${obj.label}</td>
            <td class="p-3 text-center font-bold text-slate-400">${obj.isRawPts ? 'Pts' : obj.pts + ' pts'}</td>
            <td class="p-3 text-center">
                <input type="number" min="0" value="${obj.defaultMe || 0}" data-pts="${obj.pts}" class="recap-me-obj w-16 text-center font-bold border border-slate-300 rounded py-1" oninput="recalculateRecap()">
            </td>
            <td class="p-3 text-center">
                <input type="number" min="0" value="${obj.defaultEnemy || 0}" data-pts="${obj.pts}" class="recap-enemy-obj w-16 text-center font-bold border border-slate-300 rounded py-1" oninput="recalculateRecap()">
            </td>
        </tr>
    `).join('');

    recalculateRecap();
    document.getElementById('endGameModal').classList.remove('hidden');
}

function closeEndGameModal() {
    document.getElementById('endGameModal').classList.add('hidden');
}

function recalculateRecap() {
    const myBP = Math.max(0, parseInt(document.getElementById('recapMyBP').value, 10) || 0);
    const enemyBP = Math.max(0, parseInt(document.getElementById('recapEnemyBP').value, 10) || 0);

    let myObjPts = 0;
    document.querySelectorAll('.recap-me-obj').forEach(inp => {
        const count = Math.max(0, parseInt(inp.value, 10) || 0);
        const pts = parseInt(inp.dataset.pts, 10) || 0;
        myObjPts += count * pts;
    });

    let enemyObjPts = 0;
    document.querySelectorAll('.recap-enemy-obj').forEach(inp => {
        const count = Math.max(0, parseInt(inp.value, 10) || 0);
        const pts = parseInt(inp.dataset.pts, 10) || 0;
        enemyObjPts += count * pts;
    });

    const myTotal = myBP + myObjPts;
    const enemyTotal = enemyBP + enemyObjPts;
    const diff = Math.abs(myTotal - enemyTotal);

    document.getElementById('recapMyTotal').innerText = myTotal;
    document.getElementById('recapMyBreakdown').innerText = `${myBP} BP + ${myObjPts} Obj`;

    document.getElementById('recapEnemyTotal').innerText = enemyTotal;
    document.getElementById('recapEnemyBreakdown').innerText = `${enemyBP} BP + ${enemyObjPts} Obj`;

    document.getElementById('recapDiffText').innerText = `Difference: ${diff} pts`;

    const badge = document.getElementById('recapWinnerBadge');
    if (myTotal > enemyTotal) {
        badge.innerText = "Victory!";
        badge.className = "inline-block px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-emerald-500 text-slate-950";
    } else if (enemyTotal > myTotal) {
        badge.innerText = "Defeat";
        badge.className = "inline-block px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-red-500 text-white";
    } else {
        badge.innerText = "Draw";
        badge.className = "inline-block px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-[#b59b6d] text-slate-900";
    }
}


function detectIsGeneral(unit, sectionName, isFirstCharacter) {
    if (Boolean(unit.general || unit.isGeneral || unit.is_general)) return true;

    const roleText = String(unit.role || unit.type || unit.category || '').toLowerCase();
    if (roleText.includes('general')) return true;

    const unitNameText = String(unit.name_en || unit.name || '').toLowerCase();
    if (unitNameText.includes('general')) return true;

    const hasGeneralOption = Array.isArray(unit.options) && unit.options.some(opt => {
        const optName = String(opt?.name_en || opt?.name || '').toLowerCase();
        return Boolean(opt?.active) && optName.includes('general');
    });
    if (hasGeneralOption) return true;

    return sectionName === 'characters' && isFirstCharacter;
}

function hasBsbKeyword(text) {
	//Returns true if parameter is a unit that has the BSB keyword
    const clean = String(text || '').toLowerCase();
    return clean.includes('battle standard bearer') || /\bbsb\b/.test(clean);
}

function detectHasBsb(unit) {
	//checks units to see if they are a BSB
    if (Boolean(unit.bsb || unit.isBsb || unit.hasBsb)) return true;
    if (hasBsbKeyword(unit.name_en || unit.name)) return true;

    const activeCommand = (unit.command || []).filter(c => c && c.active);
    if (activeCommand.some(c => hasBsbKeyword(c.name_en || c.name))) return true;

    const activeAddons = [
        ...(unit.options || []),
        ...(unit.equipment || []),
        ...(unit.items || []).flatMap(g => [...(g.selected || []), ...(g.magic?.selected || [])])
    ].filter(item => item && (item.active || item.amount > 0));

    return activeAddons.some(item => hasBsbKeyword(item.name_en || item.name));
}

function syncLeadershipDeadStates() {
	//updates default value in the end game screen to reflext your general or BSB being alive or dead
    general_is_dead = unitBattleStates.some(u => u.isGeneral && u.currentWounds === 0);
    bsb_is_dead = unitBattleStates.some(u => u.hasBsb && u.currentWounds === 0);

    const bsbIndicator = document.getElementById('bsbDeadIndicator');
    if (bsbIndicator) {
        bsbIndicator.classList.toggle('hidden', !bsb_is_dead);
    }
}

//functions get detatchment information for things such as Night Goblin Fanatics and Cathay Grand Cannon Ogre Loader
function getActiveDetachments(unit) {
	if (!Array.isArray(unit.detachments)) return [];
	return unit.detachments.filter(d => d && d.active !== false);
}

function getDetachmentPoints(det) {
	const qty = det.strength || det.count || det.minDetachmentSize || 1;
	const basePts = (det.points || 0) * (det.perModel ? qty : 1);
	const equipPts = (det.equipment || [])
		.filter(eq => eq && eq.active)
		.reduce((sum, eq) => sum + ((eq.points || 0) * (eq.perModel ? qty : 1)), 0);
	return basePts + equipPts;
}



//This section handles the help and about menues
const INFO_MODAL_CONTENT = {
	about: {
		eyebrow: "",
		title: "About The Old World Dashboard",
		html: `
			<p><strong>TOW Dashboard</strong> is a companion list viewer and live match tracker for <em>Warhammer: The Old World</em> built around Old World Builder (OWB) JSON exports.</p>
			<div class="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-2 text-xs">
				<div class="font-black uppercase tracking-wider text-slate-500">What It Tracks</div>
				<ul class="list-disc pl-5 space-y-1 text-slate-700">
					<li>Unit point totals including command upgrades, magic items, mounts, nested options, and detachments.</li>
					<li>Armor saves, parry indicators, unit strength, natural/monster weapons, and weapon profiles.</li>
					<li>Live Play Mode wound tracking, fleeing status, per-turn strategic locations, and end-of-game VP recaps.</li>
				</ul>
			</div>
			<div class="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-2 text-xs">
				<div class="font-black uppercase tracking-wider text-slate-500">Credits</div>
				<div>This project was created and maintained by Cameron Banff as an open source project on <u><a href="https://github.com/Birddie721/TOW-Dashboard" target="_blank" rel="noopener noreferrer">GitHub</a></u>.</div>
				<div>Huge thanks to <u><a href="https://old-world-builder.com/" target="_blank" rel="noopener noreferrer">Old World Builder</a></u>, as without that site, this one would not be possible.</div>
				<div>Also huge thanks to the <u><a href="https://www.whfb.app/" target="_blank" rel="noopener noreferrer">WHFB.app Online Rules Index</a></u>, whose rules are integral in this website.</div>
			</div>
			<div class="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-2 text-xs">
				<div class="font-black uppercase tracking-wider text-slate-500">Support</div>
				<div style="padding-bottom:7px;">If you like TOW Dashboard, you are welcome to support me on <em>Ko-Fi</em>.</div>
				<a href='https://ko-fi.com/W7W1VL4Q9' target='_blank'><img height='36' style='border:0px;height:36px;' src='https://storage.ko-fi.com/cdn/kofi5.png?v=6' border='0' alt='Support me on Ko-fi' /></a> 
			</div>
			<div class="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-2 text-xs">
				<div class="font-black uppercase tracking-wider text-slate-500">This web site is completely unofficial and in no way endorsed by Games Workshop Limited.</div>
				<p>For more information on Warhammer or any of its properties, visit <u><a href="https://warhammer.com/" target="_blank" rel="noopener noreferrer">Warhammer.com</a></u>.</p>
			</div>
		`
	},
	help: {
		eyebrow: "",
		title: "Help",
		html: `
			<div class="space-y-3 text-xs">
				<div class="bg-slate-50 rounded-xl p-3.5 border border-slate-200">
					<div class="font-black uppercase tracking-wider text-slate-800 mb-1">1. Import a List</div>
					<p class="text-slate-600">Click <strong>Import OWB JSON</strong> in the top bar and select a <code>.owb.json</code> export file. Unit cards, profiles, rules, and point totals will load automatically.</p>
				</div>
				<div class="bg-slate-50 rounded-xl p-3.5 border border-slate-200">
					<div class="font-black uppercase tracking-wider text-slate-800 mb-1">2. Look Up Rules</div>
					<p class="text-slate-600">Click any unit name, rule pill, magic item, or weapon name to open the slide-out rules reference drawer without leaving the dashboard.</p>
				</div>
				<div class="bg-slate-50 rounded-xl p-3.5 border border-slate-200">
					<div class="font-black uppercase tracking-wider text-slate-800 mb-1">3. Play Mode & Recap</div>
					<p class="text-slate-600">Click <strong>Enter Play Mode</strong> to track wounds, fleeing units, turn objectives, and enemy battle points, then open <strong>End Game &amp; Recap</strong> for final victory points.</p>
				</div>
				<div class="bg-slate-50 rounded-xl p-3.5 border border-slate-200">
					<div class="font-black uppercase tracking-wider text-slate-800 mb-1">4. Additional Help or Bugs Reporting</div>
					<p class="text-slate-600">If you have any problems, please create an issue on the <u><a href="https://github.com/Birddie721/TOW-Dashboard" target="_blank" rel="noopener noreferrer">GitHub</a></u> page.</p>
				</div>
			</div>
		`
	}
};

function toggleTopMenu(event) {
	if (event) event.stopPropagation();
	const menu = document.getElementById('topDropdownMenu');
	const btn = document.getElementById('menuToggleBtn');
	if (!menu) return;

	const isHidden = menu.classList.contains('hidden');
	menu.classList.toggle('hidden', !isHidden);
	if (btn) btn.setAttribute('aria-expanded', String(isHidden));
}

function closeTopMenu() {
	const menu = document.getElementById('topDropdownMenu');
	const btn = document.getElementById('menuToggleBtn');
	if (menu) menu.classList.add('hidden');
	if (btn) btn.setAttribute('aria-expanded', 'false');
}

function openInfoModal(section) {
	closeTopMenu();
	const data = INFO_MODAL_CONTENT[section] || INFO_MODAL_CONTENT.about;
	const modal = document.getElementById('infoModal');
	if (!modal) return;

	document.getElementById('infoModalEyebrow').innerText = data.eyebrow;
	document.getElementById('infoModalTitle').innerText = data.title;
	document.getElementById('infoModalBody').innerHTML = data.html;
	modal.classList.remove('hidden');
}

function closeInfoModal() {
	const modal = document.getElementById('infoModal');
	if (modal) modal.classList.add('hidden');
}

function handleInfoBackdropClick(event) {
	if (event.target && event.target.id === 'infoModal') {
		closeInfoModal();
	}
}

document.addEventListener('click', (event) => {
	const menu = document.getElementById('topDropdownMenu');
	const btn = document.getElementById('menuToggleBtn');
	if (!menu || menu.classList.contains('hidden')) return;
	if (!menu.contains(event.target) && (!btn || !btn.contains(event.target))) {
		closeTopMenu();
	}
});

document.addEventListener('keydown', (event) => {
	if (event.key === 'Escape') {
		closeTopMenu();
		closeInfoModal();
	}
});
//End about and help menus
