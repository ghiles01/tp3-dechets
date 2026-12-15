// TP3 – Carte choroplèthe des tonnages de déchèterie (ADEME, SINOE), D3 v7

const largeur = 560;
const hauteur = 600;
const annees = ["2009", "2011", "2013", "2015", "2017", "2019", "2021"];

let anneeChoisie = annees[0];
let typeChoisi = "DEEE";
let lignes = [];   // toutes les lignes du CSV
let json;          // le GeoJSON des départements

// 1. Fond de carte : projection conique conforme centrée sur la métropole
const projection = d3.geoConicConformal()
  .center([2.454071, 46.279229])
  .scale(2800)
  .translate([largeur / 2, hauteur / 2]);
const path = d3.geoPath().projection(projection);

const svg = d3.select("#carte").append("svg")
  .attr("viewBox", [0, 0, largeur, hauteur]);

// Échelle de couleur séquentielle : une seule teinte, du clair au foncé
const color = d3.scaleSequential(d3.interpolateBlues);
const format = d3.formatLocale({ decimal: ",", thousands: "\u202f", grouping: [3], currency: ["", " €"] }).format(",.0f");
const tooltip = d3.select("#tooltip");

// Les nombres peuvent avoir une virgule décimale : on la remplace avant parseFloat
function nombre(texte) {
  return parseFloat(String(texte).replace(/\s/g, "").replace(",", "."));
}

// Codes département : "1" -> "01" pour correspondre au GeoJSON ("2A", "2B" inchangés)
function codeDept(texte) {
  const code = String(texte).trim();
  return /^\d$/.test(code) ? "0" + code : code;
}

// 2. Chargement des deux fichiers
Promise.all([
  d3.text("donnees.csv"),
  d3.json("departements-version-simplifiee.geojson")
]).then(function ([texte, geo]) {
  json = geo;
  // Le CSV ADEME peut être séparé par ";" ou par "," : on détecte le séparateur
  const premiereLigne = texte.split("\n")[0];
  const separateur = premiereLigne.split(";").length > premiereLigne.split(",").length ? ";" : ",";
  lignes = d3.dsvFormat(separateur).parse(texte);

  remplirMenuTypes();
  preparerDonnees();
  drawMap(anneeChoisie);
}).catch(function (erreur) {
  d3.select("#message").text("Impossible de charger les données : " + erreur);
});

// Menu déroulant des types de déchets (DEEE sélectionné par défaut)
function remplirMenuTypes() {
  const types = Array.from(new Set(lignes.map(d => d.L_TYP_REG_DECHET))).filter(Boolean).sort();
  if (!types.includes(typeChoisi)) typeChoisi = types[0];
  d3.select("#type").selectAll("option")
    .data(types)
    .join("option")
    .attr("value", d => d)
    .property("selected", d => d === typeChoisi)
    .text(d => d);
}

// 6. Multi-années : pour chaque département, un dictionnaire { année: tonnage }
function preparerDonnees() {
  const donneesType = lignes.filter(d => d.L_TYP_REG_DECHET === typeChoisi);

  // Somme des tonnages par département et par année
  const parDept = d3.rollup(
    donneesType,
    v => d3.sum(v, d => nombre(d.TONNAGE_T)),
    d => codeDept(d.C_DEPT || d.DEPARTEMENT),  // la colonne s'appelle C_DEPT dans le fichier ADEME
    d => String(d.ANNEE).trim()
  );

  // Jointure avec les entités géographiques
  for (let j = 0; j < json.features.length; j++) {
    const code = json.features[j].properties.code;
    const valeurs = parDept.get(code) || new Map();
    json.features[j].properties.valeursParAnnee = Object.fromEntries(valeurs);
  }

  // 4. Domaine de couleur calculé avec d3.extent, sur toutes les années du type choisi,
  // pour que la même couleur veuille dire le même tonnage quand on bouge le curseur
  const toutesValeurs = json.features.flatMap(f => annees.map(a => f.properties.valeursParAnnee[a]))
    .filter(v => v > 0);
  color.domain(d3.extent(toutesValeurs));
  dessinerLegende();
}

// 7. Fonction de mise à jour, rappelée à chaque changement d'année ou de type
function drawMap(annee) {
  svg.selectAll("path")
    .data(json.features)
    .join("path")
    .attr("d", path)
    // 5. Info-bulle avec l'API d'événements de D3 v7
    .on("mouseover", function (event, d) {
      const val = d.properties.valeursParAnnee[anneeChoisie];
      tooltip.style("opacity", 1)
        .html("<strong>" + d.properties.nom + "</strong> (" + d.properties.code + ")<br>" +
              anneeChoisie + " : " + (val ? format(val) + " t" : "pas de donnée"));
    })
    .on("mousemove", function (event) {
      tooltip.style("left", (event.pageX + 10) + "px")
        .style("top", (event.pageY - 15) + "px");
    })
    .on("mouseout", function () {
      tooltip.style("opacity", 0);
    })
    .transition()
    .duration(400)
    .style("fill", function (d) {
      const val = d.properties.valeursParAnnee[annee];
      return val ? color(val) : "#eee";
    });
}

// Légende : barre en dégradé avec le minimum et le maximum
function dessinerLegende() {
  const [min, max] = color.domain();
  const l = 260, h = 10;
  d3.select("#legende").html("");
  const s = d3.select("#legende").append("svg").attr("width", l + 80).attr("height", 34);
  const grad = s.append("defs").append("linearGradient").attr("id", "degrade");
  d3.range(0, 1.01, 0.1).forEach(t => {
    grad.append("stop").attr("offset", t).attr("stop-color", color(min + t * (max - min)));
  });
  s.append("rect").attr("x", 0).attr("y", 0).attr("width", l).attr("height", h).attr("fill", "url(#degrade)");
  s.append("text").attr("x", 0).attr("y", 26).text(format(min) + " t");
  s.append("text").attr("x", l).attr("y", 26).attr("text-anchor", "end").text(format(max) + " t");
  s.append("rect").attr("x", l + 16).attr("y", 0).attr("width", 12).attr("height", h).attr("fill", "#eee");
  s.append("text").attr("x", l + 32).attr("y", 9).text("n.d.");
}

// 8. Curseur temporel
d3.select("#slider").on("input", function () {
  anneeChoisie = annees[this.value];
  d3.select("#annee-label").text(anneeChoisie);
  drawMap(anneeChoisie);
});

// Changement de type de déchet
d3.select("#type").on("change", function () {
  typeChoisi = this.value;
  preparerDonnees();
  drawMap(anneeChoisie);
});
