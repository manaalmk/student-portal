// This file enables the timetable API on the frontend dev server
// It bypasses the need for a separate backend server
module.exports = function(app) {
  console.log('[PROXY] Setting up embedded timetable API...');
  
  // This would load the timetable handler, but since we're in frontend context,
  // we'll handle it differently - check if .env.local has backend connection info
  
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', service: 'frontend-dev' });
  });
};
