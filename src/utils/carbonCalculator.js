// Carbon Calculation Engine - Following GHG Protocol Standards
// Simplified for SME use with data they already track

// Default emission factors (can be country-specific in backend)
export const EMISSION_FACTORS = {
  // Scope 1: Direct emissions from owned sources
  fuel: {
    petrol: { factor: 2.31, unit: 'litres', name: 'Petrol' },
    diesel: { factor: 2.68, unit: 'litres', name: 'Diesel' },
    kerosene: { factor: 2.52, unit: 'litres', name: 'Kerosene' },
    lng: { factor: 1.91, unit: 'kg', name: 'LNG' },
    cng: { factor: 2.18, unit: 'kg', name: 'CNG' },
    lpg: { factor: 1.51, unit: 'litres', name: 'LPG' },
    wood: { factor: 1.82, unit: 'kg', name: 'Wood/Biomass' },
    coal: { factor: 2.42, unit: 'kg', name: 'Coal' }
  },
  // Scope 2: Purchased electricity
  electricity: {
    // Default grid factor (kg CO2 per kWh) - varies by country
    default: 0.4,
    kenya: 0.15,      // Kenya has significant renewable
    southAfrica: 0.9, // Coal-dependent
    nigeria: 0.4,
    usa: 0.45,
    uk: 0.25,
    germany: 0.35,
    india: 0.7,
    china: 0.8,
    europe: 0.3
  },
  // Scope 3: Indirect emissions
  transport: {
    // Vehicle emissions (kg CO2 per km)
    petrol_car: 0.18,
    diesel_car: 0.16,
    petrol_van: 0.25,
    diesel_van: 0.22,
    petrol_truck: 0.35,
    diesel_truck: 0.30,
    bus: 0.09,
    motorcycle: 0.12,
    electric_car: 0.05,  // Based on average grid
    taxi_ride: 0.21,
    flight_short: 0.15,  // kg CO2 per km (short-haul)
    flight_long: 0.12,   // kg CO2 per km (long-haul)
    train: 0.04,
    ferry: 0.19
  },
  waste: {
    landfill: { factor: 0.58, unit: 'kg', name: 'Landfill Waste' },
    recycled: { factor: 0.02, unit: 'kg', name: 'Recycled Waste' },
    composted: { factor: 0.01, unit: 'kg', name: 'Composted Waste' },
    incinerated: { factor: 0.02, unit: 'kg', name: 'Incinerated Waste' },
    hazardous: { factor: 0.82, unit: 'kg', name: 'Hazardous Waste' }
  },
  // Employee commuting
  commuting: {
    car: 0.18,
    public_transport: 0.09,
    bicycle: 0,
    walking: 0,
    motorcycle: 0.12
  }
};

// Country-specific electricity grid factors
export const COUNTRY_FACTORS = {
  kenya: { name: 'Kenya', factor: 0.15, grid: 'Mostly Renewable' },
  southAfrica: { name: 'South Africa', factor: 0.90, grid: 'Coal-dependent' },
  nigeria: { name: 'Nigeria', factor: 0.40, grid: 'Mixed' },
  tanzania: { name: 'Tanzania', factor: 0.35, grid: 'Hydroelectric' },
  uganda: { name: 'Uganda', factor: 0.10, grid: 'Mostly Renewable' },
  ethiopia: { name: 'Ethiopia', factor: 0.05, grid: 'Hydroelectric' },
  usa: { name: 'United States', factor: 0.45, grid: 'Mixed' },
  uk: { name: 'United Kingdom', factor: 0.25, grid: 'Improving' },
  germany: { name: 'Germany', factor: 0.35, grid: 'Transitional' },
  india: { name: 'India', factor: 0.70, grid: 'Coal-dominant' },
  china: { name: 'China', factor: 0.80, grid: 'Coal-dominant' },
  global: { name: 'Global Average', factor: 0.45, grid: 'Mixed' }
};

// Input validation limits for SME data
export const INPUT_LIMITS = {
  electricity: { min: 0, max: 100000, unit: 'kWh', warning: 10000 },
  fuel: { min: 0, max: 50000, unit: 'litres', warning: 5000 },
  transport: { min: 0, max: 500000, unit: 'km', warning: 50000 },
  waste: { min: 0, max: 100000, unit: 'kg', warning: 10000 },
  flights: { min: 0, max: 200000, unit: 'km', warning: 20000 }
};

// Validate input values
export function validateInput(value, fieldName) {
  const limits = INPUT_LIMITS[fieldName];
  if (!limits) return { valid: true, warning: null };
  
  const numValue = parseFloat(value);
  if (isNaN(numValue)) return { valid: false, warning: 'Please enter a valid number' };
  if (numValue < limits.min) return { valid: false, warning: `Value cannot be negative` };
  if (numValue > limits.max) return { valid: false, warning: `Value seems too high. Maximum is ${limits.max} ${limits.unit}` };
  if (numValue > limits.warning) return { valid: true, warning: `High value detected. Did you mean ${numValue / 1000} thousand ${limits.unit}?` };
  
  return { valid: true, warning: null };
}

// Calculate Scope 1 Emissions (Direct)
export function calculateScope1(data) {
  let emissions = 0;
  const breakdown = {};
  
  // Fuel combustion (vehicles, generators, boilers)
  if (data.fuelQuantity && data.fuelType) {
    const factor = EMISSION_FACTORS.fuel[data.fuelType]?.factor || EMISSION_FACTORS.fuel.diesel.factor;
    emissions += data.fuelQuantity * factor;
    breakdown.fuel = {
      quantity: data.fuelQuantity,
      unit: EMISSION_FACTORS.fuel[data.fuelType]?.unit || 'litres',
      factor: factor,
      emissions: data.fuelQuantity * factor
    };
  }
  
  // Mobile combustion (company vehicles by distance)
  if (data.vehicleDistance && data.vehicleType) {
    const factor = EMISSION_FACTORS.transport[data.vehicleType]?.factor || EMISSION_FACTORS.transport.diesel_car;
    emissions += data.vehicleDistance * factor;
    breakdown.transport = {
      distance: data.vehicleDistance,
      unit: 'km',
      factor: factor,
      emissions: data.vehicleDistance * factor
    };
  }
  
  return {
    total: Math.round(emissions * 100) / 100,
    breakdown,
    description: 'Direct emissions from owned sources (vehicles, generators, boilers)'
  };
}

// Calculate Scope 2 Emissions (Purchased Energy)
export function calculateScope2(data, country = 'default') {
  let emissions = 0;
  const breakdown = {};
  
  // Electricity consumption
  if (data.electricity) {
    const gridFactor = EMISSION_FACTORS.electricity[country] || EMISSION_FACTORS.electricity.default;
    emissions += data.electricity * gridFactor;
    breakdown.electricity = {
      quantity: data.electricity,
      unit: 'kWh',
      factor: gridFactor,
      country: country,
      emissions: data.electricity * gridFactor
    };
  }
  
  return {
    total: Math.round(emissions * 100) / 100,
    breakdown,
    description: 'Purchased electricity emissions'
  };
}

// Calculate Scope 3 Emissions (Value Chain)
export function calculateScope3(data) {
  let emissions = 0;
  const breakdown = {};
  
  // Business travel
  if (data.flightDistance) {
    const isLongHaul = data.flightDistance > 1500;
    const factor = isLongHaul ? EMISSION_FACTORS.transport.flight_long : EMISSION_FACTORS.transport.flight_short;
    emissions += data.flightDistance * factor;
    breakdown.flights = {
      distance: data.flightDistance,
      unit: 'km',
      factor: factor,
      emissions: data.flightDistance * factor
    };
  }
  
  // Waste disposal
  if (data.wasteQuantity && data.wasteType) {
    const factor = EMISSION_FACTORS.waste[data.wasteType]?.factor || EMISSION_FACTORS.waste.landfill.factor;
    emissions += data.wasteQuantity * factor;
    breakdown.waste = {
      quantity: data.wasteQuantity,
      unit: 'kg',
      factor: factor,
      emissions: data.wasteQuantity * factor
    };
  }
  
  // Employee commuting (optional)
  if (data.employeeCommuting) {
    const { employees, averageDistance, transportMode } = data.employeeCommuting;
    const factor = EMISSION_FACTORS.commuting[transportMode] || EMISSION_FACTORS.commuting.car;
    emissions += employees * averageDistance * factor * 220; // ~220 working days
    breakdown.commuting = {
      employees,
      averageDistance,
      daysPerYear: 220,
      factor,
      emissions: employees * averageDistance * factor * 220
    };
  }
  
  return {
    total: Math.round(emissions * 100) / 100,
    breakdown,
    description: 'Indirect emissions from value chain'
  };
}

// Calculate total carbon footprint (all scopes)
export function calculateTotalCarbonFootprint(data, country = 'default') {
  const scope1 = calculateScope1(data);
  const scope2 = calculateScope2(data, country);
  const scope3 = calculateScope3(data);
  
  const total = scope1.total + scope2.total + scope3.total;
  
  return {
    total: Math.round(total * 100) / 100,
    scope1: scope1.total,
    scope2: scope2.total,
    scope3: scope3.total,
    breakdown: {
      scope1: scope1.breakdown,
      scope2: scope2.breakdown,
      scope3: scope3.breakdown
    },
    unit: 'kg CO₂e',
    calculatedAt: new Date().toISOString()
  };
}

// Legacy function for backward compatibility
export function calculateEmissions(category, value, fuelType = 'diesel') {
  if (category === 'petrol' || category === 'diesel' || category === 'fuel') {
    const factor = EMISSION_FACTORS.fuel[fuelType]?.factor || EMISSION_FACTORS.fuel.diesel.factor;
    return value * factor;
  }
  
  const factor = EMISSION_FACTORS[category];
  if (!factor) return 0;
  
  return value * factor.factor;
}

// Green Score Calculation
export function calculateGreenScore(totalEmissions, numberOfEmployees, industry = 'general') {
  const emissionsPerEmployee = numberOfEmployees > 0 ? totalEmissions / numberOfEmployees : totalEmissions;
  
  // Industry-specific thresholds
  const industryMultipliers = {
    manufacturing: 1.5,
    technology: 0.6,
    retail: 0.8,
    healthcare: 1.0,
    education: 0.7,
    hospitality: 1.2,
    transport: 2.0,
    agriculture: 1.3,
    general: 1.0
  };
  
  const multiplier = industryMultipliers[industry] || 1.0;
  const adjustedThreshold = emissionsPerEmployee / multiplier;
  
  let score = 'D';
  let color = 'red';
  let description = 'Poor - Significant improvement needed';
  
  if (adjustedThreshold < 50) {
    score = 'A';
    color = 'green';
    description = 'Excellent - Environmental leader';
  } else if (adjustedThreshold < 150) {
    score = 'B';
    color = 'blue';
    description = 'Good - On the right track';
  } else if (adjustedThreshold < 300) {
    score = 'C';
    color = 'amber';
    description = 'Average - Room for improvement';
  }
  
  return {
    score,
    color,
    description,
    emissionsPerEmployee: Math.round(emissionsPerEmployee * 10) / 10,
    industryAdjusted: Math.round(adjustedThreshold * 10) / 10
  };
}

// Generate recommendations based on emission breakdown
export function generateRecommendations(breakdown, greenScore) {
  const recommendations = [];
  
  // Scope 1 recommendations
  if (breakdown.scope1?.fuel?.emissions > 100) {
    recommendations.push({
      scope: 1,
      category: 'Fuel',
      priority: 'high',
      suggestion: 'Consider switching to cleaner fuel alternatives or electric vehicles',
      potentialReduction: '20-40%'
    });
  }
  
  if (breakdown.scope1?.transport?.emissions > 50) {
    recommendations.push({
      scope: 1,
      category: 'Transport',
      priority: 'medium',
      suggestion: 'Implement route optimization and consider electric vehicles',
      potentialReduction: '15-25%'
    });
  }
  
  // Scope 2 recommendations
  if (breakdown.scope2?.electricity?.emissions > 100) {
    recommendations.push({
      scope: 2,
      category: 'Electricity',
      priority: 'high',
      suggestion: 'Install solar panels or switch to renewable energy provider',
      potentialReduction: '30-60%'
    });
    recommendations.push({
      scope: 2,
      category: 'Electricity',
      priority: 'medium',
      suggestion: 'Use LED lighting and energy-efficient appliances',
      potentialReduction: '10-20%'
    });
  }
  
  // Scope 3 recommendations
  if (breakdown.scope3?.flights?.emissions > 50) {
    recommendations.push({
      scope: 3,
      category: 'Business Travel',
      priority: 'medium',
      suggestion: 'Replace short flights with train travel or virtual meetings',
      potentialReduction: '20-40%'
    });
  }
  
  if (breakdown.scope3?.waste?.emissions > 30) {
    recommendations.push({
      scope: 3,
      category: 'Waste',
      priority: 'medium',
      suggestion: 'Implement recycling program and waste reduction initiatives',
      potentialReduction: '20-30%'
    });
  }
  
  // Score-based overall recommendations
  if (greenScore?.score === 'D') {
    recommendations.push({
      scope: 'All',
      category: 'Overall',
      priority: 'high',
      suggestion: 'Consider hiring an environmental consultant for a comprehensive audit',
      potentialReduction: '30-50%'
    });
  }
  
  return recommendations.sort((a, b) => {
    const priorityOrder = { high: 1, medium: 2, low: 3 };
    return priorityOrder[a.priority] - priorityOrder[b.priority];
  });
}

// Predict next month's emissions
export function predictNextMonthEmissions(historicalData) {
  if (!historicalData || historicalData.length < 2) {
    return null;
  }
  
  // Simple linear regression
  const n = historicalData.length;
  let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
  
  historicalData.forEach((data, index) => {
    const emissions = typeof data.emissions === 'number' ? data.emissions : data.total || 0;
    sumX += index;
    sumY += emissions;
    sumXY += index * emissions;
    sumX2 += index * index;
  });
  
  const denominator = n * sumX2 - sumX * sumX;
  if (denominator === 0) return null;
  
  const slope = (n * sumXY - sumX * sumY) / denominator;
  const intercept = (sumY - slope * sumX) / n;
  
  const prediction = slope * n + intercept;
  
  return {
    predicted: Math.round(Math.max(0, prediction) * 10) / 10,
    trend: slope > 5 ? 'increasing' : slope < -5 ? 'decreasing' : 'stable',
    trendValue: Math.round(slope * 10) / 10,
    confidence: n >= 6 ? 'high' : n >= 3 ? 'medium' : 'low',
    basedOnMonths: n
  };
}

// Export all constants
export default {
  EMISSION_FACTORS,
  COUNTRY_FACTORS,
  INPUT_LIMITS,
  validateInput,
  calculateScope1,
  calculateScope2,
  calculateScope3,
  calculateTotalCarbonFootprint,
  calculateGreenScore,
  generateRecommendations,
  predictNextMonthEmissions
};
