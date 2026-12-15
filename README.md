# TP3 – Carte choroplèthe des déchets en déchèterie (D3.js)

Carte interactive des tonnages collectés en déchèterie par département (France métropolitaine, 2009–2021).

- Fond de carte : départements simplifiés (france-geojson, Grégoire David), projection `d3.geoConicConformal()`.
- Données : ADEME, SINOE – tonnage des déchèteries par type de déchet et par département (data.gouv.fr).
- Interactions : choix du type de déchet (DEEE par défaut), curseur des années, info-bulle au survol.
- Échelle de couleur séquentielle (une teinte), domaine calculé avec `d3.extent` sur toutes les années du type choisi, pour comparer les années entre elles. Gris = pas de donnée.

Lancer en local : `python -m http.server` puis ouvrir http://localhost:8000

Binôme : Ghiles HACID, Youcef HOUACHE
