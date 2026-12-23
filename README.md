# Néans

Une petite ville du Doubs qui n’existe pas : [neans.vantage-ledger.com](https://neans.vantage-ledger.com)

Un programme a fait vivre la vallée mois après mois depuis 1674, une personne à la fois. Il en est sorti 53 000 vies, des familles, des métiers, des maisons, un journal, et environ 2 900 habitants d’aujourd’hui. Depuis l’ouverture, la ville continue en temps réel : les naissances, les noces et les morts arrivent à leur heure. On la regarde comme une maquette, à n’importe quelle date, et on peut l’écouter : les cloches sonnent pour les noces, les enterrements et les incendies de ce jour-là.

Tout est inventé, sauf ce que la page « À propos » donne comme vrai : les chances de mourir, les prénoms donnés, les crues, les guerres, les lois, le temps qu’il fait en ce moment.

## Lancer chez soi

Il faut Node 24. Rien d’autre : le projet n’a aucune dépendance.

```sh
node monde/genere.mjs monde/sortie 1674 2026-12-23   # calcule la ville, une demi-minute à une minute
node serveur/serveur.mjs 8787                        # puis http://localhost:8787
```

Sans la variable `ETAT` (un dossier), rien n’est écrit : à chaque démarrage, la ville repart de son fichier et rattrape la date du jour. Au-delà de 45 jours de retard, le serveur attend dix minutes avant de rattraper, au cas où l’horloge serait fausse ; `RATTRAPE=1` l’en dispense.

## Où sont les choses

- `monde/` calcule l’histoire : les taux, les noms, les métiers, les événements, la boucle.
- `partage/` sert des deux côtés : calendriers, rues et maisons, chemins, ce que chacun fait à telle minute.
- `serveur/` garde la ville en mémoire, écrit les pages, fait avancer la journée, lit la météo et la rivière.
- `public/` contient la maquette (WebGL 2, moteur écrit pour elle), les styles et les caractères.
- `outils/` contient les essais et la préparation des données.
- `hote/` contient de quoi l’héberger sur un ordinateur à la maison.

## Essais

```sh
node outils/coherence.mjs monde/sortie/monde.json.gz   # chaque vie tient-elle debout ?
node outils/adresses.mjs monde/sortie/monde.json.gz    # le serveur répond-il partout ?
node outils/reprise.mjs monde/sortie/monde.json.gz     # redémarrage, état abîmé, longue absence : la ville tient-elle ?
node outils/pages.mjs monde/sortie/monde.json.gz       # toutes les sortes de pages : erreurs, liens morts, tournures
node outils/essaie.mjs http://localhost:8787 grand     # un visiteur à la souris ; aussi « petit » et « clavier » (demande playwright-core et CHROMIUM)
```

## Sources et caractères

Les sources sont détaillées sur la page « À propos » du site. Mortalité : Vallin et Meslé, Human Life-Table Database. Prénoms et noms de famille : Insee. Météo : [Open-Meteo](https://open-meteo.com/) (CC BY 4.0). Hauteur de la Loue : [Hub’Eau](https://hubeau.eaufrance.fr/).

Caractères : [Luciole](https://luciole-vision.com/) (CC BY 4.0) ; Old Standard, Meddon, Pinyon Script, Playwrite et Courier Prime (SIL Open Font License).
