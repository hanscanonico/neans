// À quel onglet appartient une adresse : le serveur et la page l'allument de la même façon.
export const rubrique = p => p === '/' || p === '/curiosites' ? '/' : /^\/(familles?|personne|chercher|jumeau|cimetiere|monument)(\/|$)/.test(p) ? '/familles' : /^\/journal(\/|$)/.test(p) ? '/journal' : p;
