"""Fabrique monde/donnees/*.json à partir de fichiers publics : python3 -I outils/donnees.py <dossier des téléchargements> <dossier de sortie>

Sources
- mortalité : Human Life-Table Database (lifetable.de), France, tables annuelles de Vallin et Meslé 1806-1997, puis INSEE et Eurostat jusqu'en 2020
- prénoms : INSEE, fichier des prénoms, édition 2025, département 25 ; toute la France pour ceux qui s'installent
- noms : INSEE, fichier des noms de famille, édition 2008, département 25
"""
import collections, csv, json, sys
dl, out = sys.argv[1:3]
AGES = [0, 1, 2, 3, 4, 5, 7, 10, 12, 15, 17, 20, 22, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 99]
CRISES = {1814, 1815, 1870, 1871, *range(1914, 1920), *range(1940, 1946)}  # racontées une par une dans l'histoire
q, e0 = collections.defaultdict(dict), {}
with open(dl + '/vie/FRA.csv') as f:
    for l in csv.DictReader(f):
        a, b = int(l['Year1']), int(l['Year2'])
        if l['TypeLT'] != '1': continue
        if b <= 1997:
            if a != b or l['Ref-ID'] != '1303.1' or l['AgeInt'] != '1': continue
        elif int(float(l['Ref-ID'])) not in (1567, 1656, 1765, 3201) or b - a != 2: continue
        else: a += 1  # tables triennales : l'année du milieu
        try: v = float(l['q(x)'])
        except ValueError: continue
        k = (a, l['Sex'])
        if int(l['Age']) not in q[k]: q[k][int(l['Age'])] = v
        if l['Age'] == '0': e0[k] = float(l['e(x)'])
def moyenne(c, s, large):
    ys = [y for y in range(c - large, c + large + 1) if y not in CRISES and (y, s) in q and len(q[y, s]) > 90]
    return [sum(q[y, s].get(x, q[y, s].get(x - 1, .4)) for y in ys) / len(ys) for x in AGES] if ys else None
annees, H, F = [], [], []
for c in [1810, 1820, 1830, 1840, 1850, 1860, 1868, 1880, 1890, 1900, 1910, 1922, 1930, 1937, 1948, 1955, 1965, 1975, 1985, 1995, 2005, 2012, 2018]:
    h, w = moyenne(c, '1', 4 if c < 2015 else 2), moyenne(c, '2', 4 if c < 2015 else 2)
    if h and w: annees.append(c); H.append(h); F.append(w)
r = lambda L: [float(f'{v:.5g}') for v in L]
json.dump({'ages': AGES, 'annees': annees, 'H': [r(v) for v in H], 'F': [r(v) for v in F], 'e0': {str(y): [e0[y, '1'], e0[y, '2']] for y in range(1806, 2021) if (y, '1') in e0 and (y, '2') in e0}}, open(out + '/mortalite.json', 'w'), separators=(',', ':'))
print('mortalité', annees, 'espérance de vie 1820', e0[1820, '1'], '2019', e0.get((2018, '1')), e0.get((2018, '2')))

P = collections.defaultdict(collections.Counter)
with open(dl + '/prenoms/prenoms-2025-dpt.csv') as f:
    for l in csv.DictReader(f, delimiter=';'):
        if l['dpt'] != '25' or not l['periode'].isdigit() or l['prenom'].startswith('_'): continue
        P[l['sexe'], int(l['periode']) // 4 * 4][l['prenom']] += int(l['valeur'])
ACCENTS = {n.replace('É', 'E', 1): n for n in 'Émile Éric Édouard Étienne Élise Émilie Émilien Élodie Édith Éliane Éloïse Évelyne Élisabeth Élie Éléonore Émeline Éléna Élisa Éric Éloi Émilienne Édouardine Étiennette Éloïne Élina Éline Élia Élias Éliott Éden Éloan Élyne Élya'.split()} | {'Aime': 'Aimé', 'Josephine': 'Joséphine', 'Marie-Josephe': 'Marie-Josèphe', 'Marie-Josee': 'Marie-Josée', 'Aimee': 'Aimée', 'Desire': 'Désiré', 'Desiree': 'Désirée', 'Rene': 'René', 'Renee': 'Renée', 'Andre': 'André', 'Andree': 'Andrée', 'Helene': 'Hélène', 'Therese': 'Thérèse', 'Honore': 'Honoré', 'Agnes': 'Agnès', 'Celine': 'Céline', 'Celestin': 'Célestin', 'Leon': 'Léon', 'Leonie': 'Léonie', 'Noel': 'Noël', 'Joel': 'Joël', 'Gerard': 'Gérard', 'Jose': 'José', 'Remi': 'Rémi', 'Remy': 'Rémy', 'Regis': 'Régis'}
def casse(n):
    n = casse_(n); return ACCENTS.get(n, n)
def casse_(n): return '-'.join(' '.join(m[:1] + m[1:].lower() for m in p.split(' ')) for p in n.split('-'))
# les prénoms que l'on peut donner à quelqu'un qui s'installe : ceux portés par au moins cent personnes nées en France de 1930 à 2009, du plus courant au plus rare.
# L'INSEE en garde souvent deux écritures, avec et sans accents : on retient la plus courante de celles qui en ont
import unicodedata
nu = lambda n: ''.join(c for c in unicodedata.normalize('NFD', n) if not unicodedata.combining(c))
T = {'1': collections.Counter(), '2': collections.Counter()}
with open(dl + '/prenoms/prenoms-2025-dpt.csv') as f:
    for l in csv.DictReader(f, delimiter=';'):
        if l['periode'].isdigit() and 1930 <= int(l['periode']) <= 2009 and not l['prenom'].startswith('_') and len(l['prenom']) > 2: T[l['sexe']][l['prenom']] += int(l['valeur'])
tous = {}
for s, c in T.items():
    G = collections.defaultdict(list)
    for n, v in c.items(): G[nu(n)].append((v, n))
    L = []
    for k, vs in G.items():
        t = sum(v for v, _ in vs); acc = max(((v, n) for v, n in vs if n != k), default=(0, k)); L.append((t, casse(acc[1] if acc[0] > t * .04 else k)))
    tous['H' if s == '1' else 'F'] = ','.join(n for t, n in sorted(L, key=lambda x: (-x[0], x[1])) if t >= 100)
json.dump(tous, open(out + '/prenoms-france.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('prénoms de France', {s: (L.count(',') + 1, L[:120], L[-90:]) for s, L in tous.items()})
if 'prenoms-france' in sys.argv[3:]: sys.exit()
res = {'H': {}, 'F': {}}
for (s, p), c in sorted(P.items()):
    res['H' if s == '1' else 'F'][p] = [[casse(n), v] for n, v in c.most_common(130) if len(n) > 1 and v > 3]
json.dump(res, open(out + '/prenoms.json', 'w'), ensure_ascii=False, separators=(',', ':'))
for s in 'HF': print(s, {p: (len(L), [n for n, _ in L[:4]]) for p, L in list(res[s].items())[::5]})
