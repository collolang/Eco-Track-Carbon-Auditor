import { useState, useEffect } from 'react';
import { Plus, Edit2, Trash2, Save, X, Zap, Fuel, Trash2 as WasteIcon, Plane, AlertTriangle } from 'lucide-react';
import { 
  calculateTotalCarbonFootprint, 
  calculateGreenScore, 
  validateInput,
  COUNTRY_FACTORS,
  INPUT_LIMITS
} from '../utils/carbonCalculator';
import { emissionsApi } from '../services/api';

function DataEntryDashboard() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [nextId, setNextId] = useState(1);
  const [error, setError] = useState(null);
  const [warnings, setWarnings] = useState({});
  
  // SME-friendly input form
  const [formData, setFormData] = useState({
    // Period
    month: '',
    year: new Date().getFullYear(),
    
    // Scope 2: Electricity (from electricity bills)
    electricity: '',
    
    // Scope 1: Fuel (from fuel purchases)
    fuelQuantity: '',
    fuelType: 'diesel',
    
    // Scope 1: Vehicle transport (from mileage logs)
    vehicleDistance: '',
    vehicleType: 'diesel_car',
    
    // Scope 3: Business travel (from travel records)
    flightDistance: '',
    
    // Scope 3: Waste (from waste collection receipts)
    wasteQuantity: '',
    wasteType: 'landfill',
    
    // Country for electricity grid factor
    country: 'kenya'
  });

  const months = ['January', 'February', 'March', 'April', 'May', 'June', 
                 'July', 'August', 'September', 'October', 'November', 'December'];

  // Load entries from API on mount
  useEffect(() => {
    const fetchEntries = async () => {
      try {
        setLoading(true);
        const data = await emissionsApi.getAllEntries();
        setEntries(data);
        setNextId(data.length > 0 ? Math.max(...data.map(e => e.id)) + 1 : 1);
      } catch (err) {
        console.error('Error fetching entries:', err);
        setError('Failed to load entries. Please try again.');
      } finally {
        setLoading(false);
      }
    };

    fetchEntries();
  }, []);

  // Validate inputs and show warnings
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    
    // Validate input
    const validation = validateInput(value, name);
    setWarnings(prev => ({
      ...prev,
      [name]: validation.warning
    }));
    
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  // Calculate emissions using the new system
  const calculateEmissions = () => {
    const data = {
      // Scope 2
      electricity: parseFloat(formData.electricity) || 0,
      
      // Scope 1 - Fuel
      fuelQuantity: parseFloat(formData.fuelQuantity) || 0,
      fuelType: formData.fuelType,
      
      // Scope 1 - Transport
      vehicleDistance: parseFloat(formData.vehicleDistance) || 0,
      vehicleType: formData.vehicleType,
      
      // Scope 3 - Flights
      flightDistance: parseFloat(formData.flightDistance) || 0,
      
      // Scope 3 - Waste
      wasteQuantity: parseFloat(formData.wasteQuantity) || 0,
      wasteType: formData.wasteType
    };
    
    return calculateTotalCarbonFootprint(data, formData.country);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    const emissions = calculateEmissions();
    const newEntry = {
      id: nextId,
      month: formData.month,
      year: formData.year,
      country: formData.country,
      
      // Raw inputs
      electricity: parseFloat(formData.electricity) || 0,
      fuelQuantity: parseFloat(formData.fuelQuantity) || 0,
      fuelType: formData.fuelType,
      vehicleDistance: parseFloat(formData.vehicleDistance) || 0,
      vehicleType: formData.vehicleType,
      flightDistance: parseFloat(formData.flightDistance) || 0,
      wasteQuantity: parseFloat(formData.wasteQuantity) || 0,
      wasteType: formData.wasteType,
      
      // Calculated emissions with scope breakdown
      emissions
    };

    try {
      if (editingId) {
        await emissionsApi.updateEntry(editingId, newEntry);
        setEntries(prev => prev.map(entry => entry.id === editingId ? { ...newEntry, id: editingId } : entry));
        setEditingId(null);
      } else {
        const savedEntry = await emissionsApi.createEntry(newEntry);
        setEntries(prev => [...prev, savedEntry]);
        setNextId(prev => prev + 1);
      }
      resetForm();
    } catch (err) {
      console.error('Error saving entry:', err);
      alert('Failed to save entry. Please try again.');
    }
  };

  const handleEdit = (entry) => {
    setFormData({
      month: entry.month,
      year: entry.year,
      country: entry.country || 'kenya',
      electricity: entry.electricity?.toString() || '',
      fuelQuantity: entry.fuelQuantity?.toString() || '',
      fuelType: entry.fuelType || 'diesel',
      vehicleDistance: entry.vehicleDistance?.toString() || '',
      vehicleType: entry.vehicleType || 'diesel_car',
      flightDistance: entry.flightDistance?.toString() || '',
      wasteQuantity: entry.wasteQuantity?.toString() || '',
      wasteType: entry.wasteType || 'landfill'
    });
    setEditingId(entry.id);
    setIsAdding(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this entry?')) {
      try {
        await emissionsApi.deleteEntry(id);
        setEntries(prev => prev.filter(entry => entry.id !== id));
      } catch (err) {
        console.error('Error deleting entry:', err);
        alert('Failed to delete entry. Please try again.');
      }
    }
  };

  const resetForm = () => {
    setFormData({
      month: '',
      year: new Date().getFullYear(),
      country: 'kenya',
      electricity: '',
      fuelQuantity: '',
      fuelType: 'diesel',
      vehicleDistance: '',
      vehicleType: 'diesel_car',
      flightDistance: '',
      wasteQuantity: '',
      wasteType: 'landfill'
    });
    setWarnings({});
    setIsAdding(false);
    setEditingId(null);
  };

  const getGreenScoreColor = (score) => {
    const colors = {
      'A': 'bg-green-100 text-green-800',
      'B': 'bg-blue-100 text-blue-800',
      'C': 'bg-amber-100 text-amber-800',
      'D': 'bg-red-100 text-red-800'
    };
    return colors[score] || 'bg-gray-100 text-gray-800';
  };

  // Show loading state
  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-800">Data Entry Dashboard</h1>
          <p className="text-gray-600 mt-2">Enter your monthly operational data</p>
        </div>
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="w-12 h-12 border-4 border-green-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-gray-600">Loading data...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-800">Data Entry Dashboard</h1>
          <p className="text-gray-600 mt-2">Enter your monthly operational data</p>
        </div>
        {!isAdding && (
          <button
            onClick={() => setIsAdding(true)}
            className="flex items-center space-x-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Add Entry</span>
          </button>
        )}
      </div>

      {/* Data Entry Form - SME Friendly */}
      {isAdding && (
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">
            {editingId ? 'Edit Entry' : 'Add Monthly Data'}
          </h3>
          <p className="text-sm text-gray-600 mb-6">
            Enter the data from your monthly records (electricity bills, fuel receipts, mileage logs, etc.)
          </p>
          
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Period Selection */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Month</label>
                <select
                  name="month"
                  value={formData.month}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none"
                  required
                >
                  <option value="">Select month</option>
                  {months.map(month => (
                    <option key={month} value={month}>{month}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Year</label>
                <input
                  type="number"
                  name="year"
                  value={formData.year}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Country</label>
                <select
                  name="country"
                  value={formData.country}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none"
                >
                  {Object.entries(COUNTRY_FACTORS).map(([key, value]) => (
                    <option key={key} value={key}>{value.name}</option>
                  ))}
                </select>
                <p className="text-xs text-gray-500 mt-1">
                  Grid factor: {COUNTRY_FACTORS[formData.country]?.factor} kg CO₂/kWh
                </p>
              </div>
            </div>

            {/* Scope 2: Electricity */}
            <div className="border border-gray-200 rounded-lg p-4">
              <h4 className="font-medium text-gray-800 mb-3 flex items-center">
                <Zap className="w-5 h-5 mr-2 text-yellow-500" />
                Scope 2: Electricity (from monthly bills)
              </h4>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Electricity Consumption (kWh)
                </label>
                <input
                  type="number"
                  name="electricity"
                  value={formData.electricity}
                  onChange={handleInputChange}
                  placeholder="500"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none"
                />
                {warnings.electricity && (
                  <p className="text-amber-600 text-sm mt-1 flex items-center">
                    <AlertTriangle className="w-4 h-4 mr-1" />
                    {warnings.electricity}
                  </p>
                )}
                <p className="text-xs text-gray-500 mt-1">
                  Enter kWh from your electricity bill
                </p>
              </div>
            </div>

            {/* Scope 1: Fuel & Transport */}
            <div className="border border-gray-200 rounded-lg p-4">
              <h4 className="font-medium text-gray-800 mb-3 flex items-center">
                <Fuel className="w-5 h-5 mr-2 text-red-500" />
                Scope 1: Fuel & Transport
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Fuel Purchased (litres)
                  </label>
                  <input
                    type="number"
                    name="fuelQuantity"
                    value={formData.fuelQuantity}
                    onChange={handleInputChange}
                    placeholder="200"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none"
                  />
                  {warnings.fuelQuantity && (
                    <p className="text-amber-600 text-sm mt-1 flex items-center">
                      <AlertTriangle className="w-4 h-4 mr-1" />
                      {warnings.fuelQuantity}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Fuel Type</label>
                  <select
                    name="fuelType"
                    value={formData.fuelType}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none"
                  >
                    <option value="diesel">Diesel</option>
                    <option value="petrol">Petrol</option>
                    <option value="kerosene">Kerosene</option>
                    <option value="lpg">LPG</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Vehicle Distance (km)
                  </label>
                  <input
                    type="number"
                    name="vehicleDistance"
                    value={formData.vehicleDistance}
                    onChange={handleInputChange}
                    placeholder="1000"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Vehicle Type</label>
                  <select
                    name="vehicleType"
                    value={formData.vehicleType}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none"
                  >
                    <option value="petrol_car">Petrol Car</option>
                    <option value="diesel_car">Diesel Car</option>
                    <option value="petrol_van">Petrol Van</option>
                    <option value="diesel_van">Diesel Van</option>
                    <option value="petrol_truck">Petrol Truck</option>
                    <option value="diesel_truck">Diesel Truck</option>
                    <option value="bus">Bus</option>
                    <option value="motorcycle">Motorcycle</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Scope 3: Business Travel & Waste */}
            <div className="border border-gray-200 rounded-lg p-4">
              <h4 className="font-medium text-gray-800 mb-3 flex items-center">
                <Plane className="w-5 h-5 mr-2 text-blue-500" />
                Scope 3: Business Travel & Waste
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Business Travel - Flights (km)
                  </label>
                  <input
                    type="number"
                    name="flightDistance"
                    value={formData.flightDistance}
                    onChange={handleInputChange}
                    placeholder="0"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none"
                  />
                  {warnings.flights && (
                    <p className="text-amber-600 text-sm mt-1 flex items-center">
                      <AlertTriangle className="w-4 h-4 mr-1" />
                      {warnings.flights}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Waste Generated (kg)
                  </label>
                  <input
                    type="number"
                    name="wasteQuantity"
                    value={formData.wasteQuantity}
                    onChange={handleInputChange}
                    placeholder="100"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Waste Type</label>
                  <select
                    name="wasteType"
                    value={formData.wasteType}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none"
                  >
                    <option value="landfill">Landfill</option>
                    <option value="recycled">Recycled</option>
                    <option value="composted">Composted</option>
                    <option value="incinerated">Incinerated</option>
                    <option value="hazardous">Hazardous</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex space-x-2">
              <button
                type="submit"
                className="flex items-center space-x-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors"
              >
                <Save className="w-4 h-4" />
                <span>{editingId ? 'Update' : 'Save'}</span>
              </button>
              <button
                type="button"
                onClick={resetForm}
                className="flex items-center space-x-2 bg-gray-300 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-400 transition-colors"
              >
                <X className="w-4 h-4" />
                <span>Cancel</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Data Table */}
      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Period</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Scope 1</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Scope 2</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Scope 3</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Total</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Score</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {entries.length === 0 ? (
                <tr>
                  <td colSpan="7" className="px-6 py-8 text-center text-gray-500">
                    No entries yet. Click "Add Entry" to start tracking your carbon footprint.
                  </td>
                </tr>
              ) : (
                entries.map((entry) => {
                  const emissions = entry.emissions || {};
                  const scope1 = emissions.scope1 || 0;
                  const scope2 = emissions.scope2 || 0;
                  const scope3 = emissions.scope3 || 0;
                  const total = emissions.total || 0;
                  const greenScore = calculateGreenScore(total, 50);
                  
                  return (
                    <tr key={entry.id}>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        {entry.month} {entry.year}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {scope1.toFixed(1)} kg
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {scope2.toFixed(1)} kg
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {scope3.toFixed(1)} kg
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        {total.toFixed(1)} kg CO₂e
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getGreenScoreColor(greenScore.score)}`}>
                          {greenScore.score}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <button
                          onClick={() => handleEdit(entry)}
                          className="text-green-600 hover:text-green-900 mr-3"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(entry.id)}
                          className="text-red-600 hover:text-red-900"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default DataEntryDashboard;

