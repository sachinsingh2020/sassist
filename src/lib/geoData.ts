export interface GeoCity {
  name: string;
  code: string;
  district: string;
  town?: string;
  taluka?: string;
  territories: string[];
  samplePincodes: string[];
}

export interface GeoState {
  name: string;
  code: string;
  country: string;
  countryCode: string;
  zone: "North" | "South" | "East" | "West" | "Central" | "North-East";
  cities: GeoCity[];
}

export const INDIA_ZONES = [
  "North",
  "South",
  "East",
  "West",
  "Central",
  "North-East",
] as const;

export const INDIA_GEO_DATA: GeoState[] = [
  {
    name: "Maharashtra",
    code: "MH",
    country: "India",
    countryCode: "IN",
    zone: "West",
    cities: [
      { name: "Mumbai", code: "BOM", district: "Mumbai Suburban", town: "Andheri", taluka: "Andheri", territories: ["Mumbai Central", "Andheri West", "Bandra Kurla", "Borivali East", "Thane City"], samplePincodes: ["400001", "400050", "400051", "400053", "400092"] },
      { name: "Pune", code: "PNQ", district: "Pune", town: "Kothrud", taluka: "Haveli", territories: ["Kothrud", "Shivajinagar", "Hinjawadi IT", "Hadapsar", "Viman Nagar"], samplePincodes: ["411001", "411004", "411038", "411057", "411014"] },
      { name: "Nagpur", code: "NAG", district: "Nagpur", town: "Sitabuldi", taluka: "Nagpur Urban", territories: ["Sitabuldi", "Dharampeth", "Wardhaman Nagar", "MIDC Butibori"], samplePincodes: ["440001", "440010", "440008", "441108"] },
      { name: "Nashik", code: "ISK", district: "Nashik", town: "Panchavati", taluka: "Nashik", territories: ["Panchavati", "Satpur MIDC", "Indira Nagar", "Ambad"], samplePincodes: ["422001", "422003", "422007", "422010"] },
    ],
  },
  {
    name: "Gujarat",
    code: "GJ",
    country: "India",
    countryCode: "IN",
    zone: "West",
    cities: [
      { name: "Ahmedabad", code: "AMD", district: "Ahmedabad", town: "Navrangpura", taluka: "Ahmedabad City", territories: ["Navrangpura", "SG Highway", "Maninagar", "Prahlad Nagar", "Naroda GIDC"], samplePincodes: ["380001", "380009", "380015", "380051", "382330"] },
      { name: "Surat", code: "STV", district: "Surat", town: "Adajan", taluka: "Chorasi", territories: ["Athwa Lines", "Ring Road Textile", "Adajan", "Varachha Diamond"], samplePincodes: ["395001", "395002", "395007", "395006"] },
      { name: "Vadodara", code: "BDQ", district: "Vadodara", town: "Alkapuri", taluka: "Vadodara", territories: ["Alkapuri", "Akota", "Makarpura GIDC"], samplePincodes: ["390001", "390007", "390010"] },
      { name: "Rajkot", code: "RAJ", district: "Rajkot", town: "Kalawad Road", taluka: "Rajkot", territories: ["Kalawad Road", "Yagnik Road", "Metoda GIDC"], samplePincodes: ["360001", "360005"] },
    ],
  },
  {
    name: "Goa",
    code: "GA",
    country: "India",
    countryCode: "IN",
    zone: "West",
    cities: [
      { name: "Panaji", code: "PNJ", district: "North Goa", town: "Miramar", taluka: "Tiswadi", territories: ["Panaji Market", "Miramar"], samplePincodes: ["403001"] },
      { name: "Margao", code: "MGO", district: "South Goa", town: "Fatorda", taluka: "Salcete", territories: ["Margao City", "Fatorda"], samplePincodes: ["403601"] },
    ],
  },
  {
    name: "Delhi",
    code: "DL",
    country: "India",
    countryCode: "IN",
    zone: "North",
    cities: [
      { name: "New Delhi", code: "NDL", district: "Central Delhi", town: "Connaught Place", taluka: "Chanakyapuri", territories: ["Connaught Place", "Karol Bagh", "Lajpat Nagar", "Chandni Chowk"], samplePincodes: ["110001", "110005", "110024", "110006"] },
      { name: "South Delhi", code: "SDL", district: "South Delhi", town: "Saket", taluka: "Hauz Khas", territories: ["Saket", "Hauz Khas", "Okhla Industrial", "Nehru Place"], samplePincodes: ["110017", "110016", "110020", "110019"] },
    ],
  },
  {
    name: "Uttar Pradesh",
    code: "UP",
    country: "India",
    countryCode: "IN",
    zone: "North",
    cities: [
      { name: "Noida", code: "NOI", district: "Gautam Buddha Nagar", town: "Sector 18", taluka: "Dadri", territories: ["Sector 18 Commercial", "Sector 62 IT Park", "Sector 63 Industrial", "Greater Noida"], samplePincodes: ["201301", "201309", "201307", "201310"] },
      { name: "Lucknow", code: "LKO", district: "Lucknow", town: "Gomti Nagar", taluka: "Lucknow", territories: ["Hazratganj", "Gomti Nagar", "Alambagh", "Indira Nagar"], samplePincodes: ["226001", "226010", "226005", "226016"] },
      { name: "Kanpur", code: "KNU", district: "Kanpur Nagar", town: "Civil Lines", taluka: "Kanpur", territories: ["Mall Road", "Fazalganj Industrial", "Civil Lines", "Govind Nagar"], samplePincodes: ["208001", "208012", "208006", "208022"] },
      { name: "Agra", code: "AGR", district: "Agra", town: "Sanjay Place", taluka: "Agra", territories: ["Sanjay Place", "Sadar Bazaar", "Kamla Nagar"], samplePincodes: ["282001", "282002"] },
      { name: "Varanasi", code: "VNS", district: "Varanasi", town: "Sigra", taluka: "Varanasi", territories: ["Sigra", "Lanka", "Cantt"], samplePincodes: ["221001", "221010"] },
    ],
  },
  {
    name: "Rajasthan",
    code: "RJ",
    country: "India",
    countryCode: "IN",
    zone: "North",
    cities: [
      { name: "Jaipur", code: "JAI", district: "Jaipur", town: "Malviya Nagar", taluka: "Jaipur", territories: ["MI Road", "Vaishali Nagar", "Malviya Nagar", "Sitapura"], samplePincodes: ["302001", "302017", "302021"] },
      { name: "Udaipur", code: "UDR", district: "Udaipur", town: "Hiran Magri", taluka: "Girwa", territories: ["Hiran Magri", "Fatehpura"], samplePincodes: ["313001", "313002"] },
      { name: "Jodhpur", code: "JDH", district: "Jodhpur", town: "Sardarpura", taluka: "Jodhpur", territories: ["Sardarpura", "Shastri Nagar"], samplePincodes: ["342001", "342003"] },
    ],
  },
  {
    name: "Haryana",
    code: "HR",
    country: "India",
    countryCode: "IN",
    zone: "North",
    cities: [
      { name: "Gurugram", code: "GGN", district: "Gurugram", town: "DLF Phase 2", taluka: "Gurugram", territories: ["Cyber City", "Sohna Road", "MG Road"], samplePincodes: ["122001", "122002", "122018"] },
      { name: "Faridabad", code: "FBD", district: "Faridabad", town: "NIT", taluka: "Faridabad", territories: ["NIT Faridabad", "Sector 15"], samplePincodes: ["121001", "121007"] },
    ],
  },
  {
    name: "Punjab",
    code: "PB",
    country: "India",
    countryCode: "IN",
    zone: "North",
    cities: [
      { name: "Ludhiana", code: "LUH", district: "Ludhiana", town: "Model Town", taluka: "Ludhiana East", territories: ["Model Town", "Feroze Gandhi Market"], samplePincodes: ["141001", "141002"] },
      { name: "Amritsar", code: "ATQ", district: "Amritsar", town: "Ranjit Avenue", taluka: "Amritsar", territories: ["Ranjit Avenue", "Lawrence Road"], samplePincodes: ["143001"] },
    ],
  },
  {
    name: "Madhya Pradesh",
    code: "MP",
    country: "India",
    countryCode: "IN",
    zone: "Central",
    cities: [
      { name: "Indore", code: "IDR", district: "Indore", town: "Vijay Nagar", taluka: "Indore", territories: ["Vijay Nagar", "Rajwada", "Pithampur"], samplePincodes: ["452001", "452010"] },
      { name: "Bhopal", code: "BHO", district: "Bhopal", town: "MP Nagar", taluka: "Huzur", territories: ["MP Nagar", "Arera Colony", "New Market"], samplePincodes: ["462001", "462011"] },
    ],
  },
  {
    name: "Chhattisgarh",
    code: "CG",
    country: "India",
    countryCode: "IN",
    zone: "Central",
    cities: [
      { name: "Raipur", code: "RPR", district: "Raipur", town: "Pandri", taluka: "Raipur", territories: ["Pandri", "Telibandha", "Shankar Nagar"], samplePincodes: ["492001", "492004"] },
    ],
  },
  {
    name: "Karnataka",
    code: "KA",
    country: "India",
    countryCode: "IN",
    zone: "South",
    cities: [
      { name: "Bengaluru", code: "BLR", district: "Bengaluru Urban", town: "Indiranagar", taluka: "Bengaluru North", territories: ["Indiranagar", "Koramangala", "Whitefield", "Jayanagar", "Electronic City"], samplePincodes: ["560001", "560034", "560038", "560066", "560100"] },
      { name: "Mysuru", code: "MYQ", district: "Mysuru", town: "Gokulam", taluka: "Mysuru", territories: ["Gokulam", "Jayalakshmipuram", "Kuvempunagar", "Hebbal Industrial"], samplePincodes: ["570001", "570002", "570023", "570016"] },
    ],
  },
  {
    name: "Tamil Nadu",
    code: "TN",
    country: "India",
    countryCode: "IN",
    zone: "South",
    cities: [
      { name: "Chennai", code: "MAA", district: "Chennai", town: "T Nagar", taluka: "Mambalam", territories: ["T Nagar", "Anna Nagar", "Adyar", "Guindy Industrial", "Velachery"], samplePincodes: ["600001", "600017", "600020", "600032", "600042"] },
      { name: "Coimbatore", code: "CJB", district: "Coimbatore", town: "RS Puram", taluka: "Coimbatore North", territories: ["RS Puram", "Gandhipuram", "Peelamedu", "Sidco Industrial"], samplePincodes: ["641001", "641002", "641004", "641021"] },
    ],
  },
  {
    name: "Telangana",
    code: "TS",
    country: "India",
    countryCode: "IN",
    zone: "South",
    cities: [
      { name: "Hyderabad", code: "HYD", district: "Hyderabad", town: "Banjara Hills", taluka: "Khairatabad", territories: ["HITEC City", "Banjara Hills", "Secunderabad", "Gachibowli", "Begumpet"], samplePincodes: ["500001", "500034", "500081", "500032", "500003"] },
    ],
  },
  {
    name: "Andhra Pradesh",
    code: "AP",
    country: "India",
    countryCode: "IN",
    zone: "South",
    cities: [
      { name: "Visakhapatnam", code: "VTZ", district: "Visakhapatnam", town: "MVP Colony", taluka: "Visakhapatnam Urban", territories: ["MVP Colony", "Gajuwaka", "Dwaraka Nagar"], samplePincodes: ["530001", "530016"] },
      { name: "Vijayawada", code: "VGA", district: "NTR", town: "Benz Circle", taluka: "Vijayawada Urban", territories: ["Benz Circle", "Governorpet"], samplePincodes: ["520001", "520010"] },
    ],
  },
  {
    name: "Kerala",
    code: "KL",
    country: "India",
    countryCode: "IN",
    zone: "South",
    cities: [
      { name: "Kochi", code: "COK", district: "Ernakulam", town: "Edappally", taluka: "Kanayannur", territories: ["Edappally", "MG Road", "Kakkanad"], samplePincodes: ["682001", "682024"] },
    ],
  },
  {
    name: "West Bengal",
    code: "WB",
    country: "India",
    countryCode: "IN",
    zone: "East",
    cities: [
      { name: "Kolkata", code: "CCU", district: "Kolkata", town: "Salt Lake", taluka: "Kolkata", territories: ["Park Street", "Salt Lake Sector V", "Bara Bazaar", "New Town"], samplePincodes: ["700001", "700016", "700091", "700156"] },
      { name: "Siliguri", code: "IXB", district: "Darjeeling", town: "Sevoke Road", taluka: "Matigara", territories: ["Sevoke Road", "Hill Cart Road"], samplePincodes: ["734001"] },
    ],
  },
  {
    name: "Bihar",
    code: "BR",
    country: "India",
    countryCode: "IN",
    zone: "East",
    cities: [
      { name: "Patna", code: "PAT", district: "Patna", town: "Boring Road", taluka: "Patna Sadar", territories: ["Boring Road", "Kankarbagh", "Fraser Road"], samplePincodes: ["800001", "800020"] },
    ],
  },
  {
    name: "Odisha",
    code: "OD",
    country: "India",
    countryCode: "IN",
    zone: "East",
    cities: [
      { name: "Bhubaneswar", code: "BBI", district: "Khordha", town: "Saheed Nagar", taluka: "Bhubaneswar", territories: ["Saheed Nagar", "Nayapalli", "Patia"], samplePincodes: ["751001", "751007"] },
    ],
  },
  {
    name: "Assam",
    code: "AS",
    country: "India",
    countryCode: "IN",
    zone: "North-East",
    cities: [
      { name: "Guwahati", code: "GAU", district: "Kamrup Metropolitan", town: "Dispur", taluka: "Dispur", territories: ["Dispur", "GS Road", "Paltan Bazaar"], samplePincodes: ["781001", "781006"] },
    ],
  },
];

export function getStates(): { name: string; code: string; zone: string; country: string; countryCode: string }[] {
  return INDIA_GEO_DATA.map((s) => ({
    name: s.name,
    code: s.code,
    zone: s.zone,
    country: s.country,
    countryCode: s.countryCode,
  }));
}

export function getCities(stateName: string): GeoCity[] {
  const found = INDIA_GEO_DATA.find((s) => s.name.toLowerCase() === stateName.toLowerCase());
  return found ? found.cities : [];
}

export function getTerritories(stateName: string, cityName: string): string[] {
  const cities = getCities(stateName);
  const city = cities.find((c) => c.name.toLowerCase() === cityName.toLowerCase());
  return city ? city.territories : [];
}

export function getDistrict(stateName: string, cityName: string): string | null {
  const cities = getCities(stateName);
  const city = cities.find((c) => c.name.toLowerCase() === cityName.toLowerCase());
  return city ? city.district : null;
}
