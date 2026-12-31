"""Every model, by group, in the order the contact sheets show them."""
import featured, fauna

GROUPS = {
    'featured': [fauna.COW, fauna.MOON_COW, featured.EXPLORER, featured.SKY],
    'animals': [fauna.COW] + fauna.ANIMALS,
    'creatures': [fauna.MOON_COW] + fauna.CREATURES,
}
try:
    import people
    import goblins, folk, gods
    GROUPS['people'] = people.PEOPLE + folk.FOLK + [featured.EXPLORER, featured.SKY] + gods.GODS + goblins.GOBLINS
except ImportError:
    pass
try:
    import vehicles
    GROUPS['vehicles'] = vehicles.VEHICLES
except ImportError:
    pass
try:
    import dragons
    GROUPS['dragons'] = dragons.DRAGONS
except ImportError:
    pass
try:
    import machines
    GROUPS['machines'] = machines.MACHINES
except ImportError:
    pass
