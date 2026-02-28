export const MNNIT_REGIONS = [
  "AGRA",
  "BHUBANESHWAR",
  "DEHRADUN",
  "GUWAHATI",
  "JABALPUR",
  "LUCKNOW",
  "PATNA",
  "RAIPUR",
  "RANCHI",
  "SILCHAR",
  "TINSUKIA",
  "VARANASI",
];

export const IHFC_REGIONS = [
  "AHMEDABAD",
  "BANGALORE",
  "BHOPAL",
  "CHANDIGARH",
  "CHENNAI",
  "DELHI",
  "ERNAKULAM",
  "GURGAON",
  "HYDERABAD",
  "JAIPUR",
  "JAMMU",
  "KOLKATA",
  "MUMBAI",
];

export function getRegionsForSource(source: "IHFC" | "MNNIT"): string[] {
  return source === "MNNIT" ? MNNIT_REGIONS : IHFC_REGIONS;
}
