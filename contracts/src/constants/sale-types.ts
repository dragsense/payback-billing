export const SALE_TYPES = [
  "Goods at standard rate (default)",
  "Goods at Reduced Rate",
  "Goods at zero-rate",
  "Petroleum Products",
  "Electricity Supply to Retailers",
  "SIM",
  "Gas to CNG stations",
  "Mobile Phones",
  "Rerollable scrap by ship breakers",
  "Processing/Conversion of Goods",
  "3rd Schedule Goods",
  "Goods (FED in ST Mode)",
  "Services (FED in ST Mode)",
  "Services",
  "Exempt goods",
  "DTRE goods",
  "Cotton ginners",
  "Electric Vehicle",
  "Cement /Concrete Block",
  "Telecommunication services",
  "Steel melting and re-rolling",
  "Ship breaking",
  "Potassium Chlorate",
  "Non-Adjustable Supplies",
  "Goods as per SRO.297(I)/2023",
  "CNG Sales",
  "Toll Manufacturing"
];


export const SALE_TYPE_SCENARIO_MAP: Record<
  string,
  {
    registered: string;
    unregistered: string;
    rule?: "buyer" | "tax";
  }
> = {
  // =====================
  // GOODS - STANDARD
  // =====================
  "Goods at standard rate (default)": {
    registered: "SN001",
    unregistered: "SN002",
  },

  "Steel melting and re-rolling": {
    registered: "SN003",
    unregistered: "SN003",
  },

  "Ship breaking": {
    registered: "SN004",
    unregistered: "SN004",
  },

  "Goods at Reduced Rate": {
    registered: "SN005",
    unregistered: "SN005",
  },

  "Exempt goods": {
    registered: "SN006",
    unregistered: "SN006",
  },

  "Goods at zero-rate": {
    registered: "SN007",
    unregistered: "SN007",
  },

  "3rd Schedule Goods": {
    registered: "SN008",
    unregistered: "SN008",
  },

  "Cotton ginners": {
    registered: "SN009",
    unregistered: "SN009",
  },

  "Telecommunication services (Goods classification)": {
    registered: "SN010",
    unregistered: "SN010",
  },

  "Toll Manufacturing": {
    registered: "SN011",
    unregistered: "SN011",
  },

  "Petroleum Products": {
    registered: "SN012",
    unregistered: "SN012",
  },

  "Electricity Supply to Retailers": {
    registered: "SN013",
    unregistered: "SN013",
  },

  "Gas to CNG stations": {
    registered: "SN014",
    unregistered: "SN014",
  },

  "Mobile Phones": {
    registered: "SN015",
    unregistered: "SN015",
  },

  "Processing/Conversion of Goods": {
    registered: "SN016",
    unregistered: "SN016",
  },

  "Goods (FED in ST Mode)": {
    registered: "SN017",
    unregistered: "SN017",
    rule: "tax",
  },

  // =====================
  // SERVICES
  // =====================

  "Services": {
    registered: "SN019",
    unregistered: "SN019",
    rule: "buyer",
  },

  "Services (FED in ST Mode)": {
    registered: "SN018",
    unregistered: "SN018",
    rule: "tax",
  },

  "Telecommunication Services": {
    registered: "SN010",
    unregistered: "SN010",
  },

  // =====================
  // SPECIAL CASES
  // =====================

  "DTRE goods": {
    registered: "SN020",
    unregistered: "SN020",
  },

  "Non-Adjustable Supplies": {
    registered: "SN021",
    unregistered: "SN021",
  },

  "Rerollable scrap by ship breakers": {
    registered: "SN022",
    unregistered: "SN022",
  },

  "Potassium Chlorate": {
    registered: "SN023",
    unregistered: "SN023",
  },

  "Goods as per SRO.297(I)/2023": {
    registered: "SN024",
    unregistered: "SN024",
  },

  "CNG Sales": {
    registered: "SN025",
    unregistered: "SN025",
  },

  "SIM": {
    registered: "SN026",
    unregistered: "SN026",
  },

  "Electric Vehicle": {
    registered: "SN027",
    unregistered: "SN027",
  },

  "Cement /Concrete Block": {
    registered: "SN028",
    unregistered: "SN028",
  },
};

/** Scenario serial for an FBR invoice line — falls back to the default
 * standard-rate scenario when the sale type isn't mapped. */
export const getScenarioId = (
  saleType: string,
  isRegistered: boolean,
): string => {
  const mapping = SALE_TYPE_SCENARIO_MAP[saleType];
  if (!mapping) return isRegistered ? "SN001" : "SN002";
  return isRegistered ? mapping.registered : mapping.unregistered;
};
