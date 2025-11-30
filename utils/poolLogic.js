/**
 * Business Logic for Fish Pool Monitoring System (Variant 6)
 * 
 * Rules:
 * 1. If Temperature < 20°C -> Heater ON
 * 2. If pH < 7.0 -> Chemical Pump ON (adding alkaline)
 * 3. If Oxygen < 5 mg/L -> Aerator MAX intensity
 */

/**
 * Calculate pool control state based on sensor readings
 * @param {number} temperature - Temperature in °C
 * @param {number} ph - pH value
 * @param {number} oxygen - Oxygen in mg/L
 * @param {Object} manualOverrides - Manual override states
 * @returns {Object} - Computed control state {heater, pump, aerator, aeratorIntensity}
 */
export const calculatePoolState = (
  temperature,
  ph,
  oxygen,
  manualOverrides = {}
) => {
  let heater = false;
  let pump = false;
  let aerator = false;
  let aeratorIntensity = 0;

  // Rule 1: Temperature < 20°C -> Heater ON
  if (temperature < 20) {
    heater = true;
  }

  // Rule 2: pH < 7.0 -> Chemical Pump ON
  if (ph < 7.0) {
    pump = true;
  }

  // Rule 3: Oxygen < 5 mg/L -> Aerator MAX intensity
  if (oxygen < 5) {
    aerator = true;
    aeratorIntensity = 100; // MAX intensity
  } else if (oxygen < 6) {
    // Gradual intensity based on oxygen level
    aerator = true;
    aeratorIntensity = Math.round((6 - oxygen) * 50); // 0-50% intensity
  }

  // Apply manual overrides
  if (manualOverrides.heater !== undefined) {
    heater = manualOverrides.heater;
  }
  if (manualOverrides.pump !== undefined) {
    pump = manualOverrides.pump;
  }
  if (manualOverrides.aerator !== undefined) {
    aerator = manualOverrides.aerator;
    if (!aerator) {
      aeratorIntensity = 0;
    }
  }

  return {
    heater,
    pump,
    aerator,
    aeratorIntensity,
  };
};

