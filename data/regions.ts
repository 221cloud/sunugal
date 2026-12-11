export interface Region {
  id: string;
  name: string;
  description: string;
}

export const regions: Region[] = [
  { id: "dakar", name: "Dakar", description: "Capitale et presqu’île du Cap-Vert" },
  { id: "diourbel", name: "Diourbel", description: "Au cœur du Baol" },
  { id: "fatick", name: "Fatick", description: "Îles et bolongs du Sine-Saloum" },
  { id: "kaffrine", name: "Kaffrine", description: "Terres du Ndoucoumane" },
  { id: "kaolack", name: "Kaolack", description: "Carrefour du centre-ouest" },
  { id: "kedougou", name: "Kédougou", description: "Collines et paysages du sud-est" },
  { id: "kolda", name: "Kolda", description: "Région du Fouladou" },
  { id: "louga", name: "Louga", description: "Terres du Ndiambour" },
  { id: "matam", name: "Matam", description: "Rives du fleuve Sénégal" },
  { id: "saint-louis", name: "Saint-Louis", description: "Ville historique du nord" },
  { id: "sedhiou", name: "Sédhiou", description: "Au fil du fleuve Casamance" },
  { id: "tambacounda", name: "Tambacounda", description: "Portes du Sénégal oriental" },
  { id: "thies", name: "Thiès", description: "Région des Niayes et du Cayor" },
  { id: "ziguinchor", name: "Ziguinchor", description: "Cœur de la Basse-Casamance" },
];
