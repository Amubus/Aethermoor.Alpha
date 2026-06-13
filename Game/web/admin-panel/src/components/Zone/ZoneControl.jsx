import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, Typography, Button, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Slider, Switch, Box, Chip, IconButton, Dialog, DialogTitle, DialogContent, DialogActions, FormControl, InputLabel, Select, MenuItem, Grid } from '@mui/material';
import { Edit, Save, Cancel, Refresh, WbSunny, NightsStay, Cloud } from '@mui/icons-material';

const ZoneControl = () => {
  const [zones, setZones] = useState([]);
  const [selectedZone, setSelectedZone] = useState(null);
  const [editDialog, setEditDialog] = useState(false);
  const [zoneSettings, setZoneSettings] = useState({
    spawnRate: 1.0,
    lootRate: 1.0,
    expRate: 1.0,
    dayNightCycle: 'normal',
    weather: 'none',
    eventActive: ''
  });

  useEffect(() => {
    fetchZones();
  }, []);

  const fetchZones = async () => {
    try {
      const response = await fetch('/api/admin/zones');
      const data = await response.json();
      setZones(data);
    } catch (error) {
      console.error('Failed to fetch zones:', error);
    }
  };

  const handleEditZone = (zone) => {
    setSelectedZone(zone);
    setZoneSettings({
      spawnRate: zone.spawnRate || 1.0,
      lootRate: zone.lootRate || 1.0,
      expRate: zone.expRate || 1.0,
      dayNightCycle: zone.dayNightCycle || 'normal',
      weather: zone.weather || 'none',
      eventActive: zone.eventActive || ''
    });
    setEditDialog(true);
  };

  const handleSaveZone = async () => {
    try {
      await fetch(`/api/admin/zones/${selectedZone.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(zoneSettings)
      });
      setEditDialog(false);
      fetchZones();
    } catch (error) {
      console.error('Failed to save zone settings:', error);
    }
  };

  const handleDayNightChange = async (zoneId, cycle) => {
    try {
      await fetch(`/api/admin/zones/${zoneId}/daynight`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cycle })
      });
      fetchZones();
    } catch (error) {
      console.error('Failed to change day/night:', error);
    }
  };

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" gutterBottom>Zone Control</Typography>
      
      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Zone ID</TableCell>
              <TableCell>Name</TableCell>
              <TableCell>Biome</TableCell>
              <TableCell>Spawn Rate</TableCell>
              <TableCell>Loot Rate</TableCell>
              <TableCell>Exp Rate</TableCell>
              <TableCell>Time</TableCell>
              <TableCell>Weather</TableCell>
              <TableCell>Event</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {zones.map((zone) => (
              <TableRow key={zone.id}>
                <TableCell>{zone.id}</TableCell>
                <TableCell>{zone.name}</TableCell>
                <TableCell>{zone.biome}</TableCell>
                <TableCell>
                  <Chip 
                    label={`${(zone.spawnRate * 100).toFixed(0)}%`} 
                    color={zone.spawnRate >= 1.0 ? 'default' : 'primary'}
                    size="small"
                  />
                </TableCell>
                <TableCell>
                  <Chip 
                    label={`${(zone.lootRate * 100).toFixed(0)}%`} 
                    color={zone.lootRate >= 1.0 ? 'default' : 'secondary'}
                    size="small"
                  />
                </TableCell>
                <TableCell>
                  <Chip 
                    label={`${(zone.expRate * 100).toFixed(0)}%`} 
                    color={zone.expRate >= 1.0 ? 'default' : 'success'}
                    size="small"
                  />
                </TableCell>
                <TableCell>
                  <IconButton onClick={() => handleDayNightChange(zone.id, zone.dayNightCycle === 'day' ? 'night' : 'day')}>
                    {zone.dayNightCycle === 'day' ? <WbSunny /> : <NightsStay />}
                  </IconButton>
                </TableCell>
                <TableCell>
                  <Chip label={zone.weather || 'None'} size="small" />
                </TableCell>
                <TableCell>
                  <Chip 
                    label={zone.eventActive || 'None'} 
                    color={zone.eventActive ? 'error' : 'default'}
                    size="small"
                  />
                </TableCell>
                <TableCell>
                  <IconButton onClick={() => handleEditZone(zone)}>
                    <Edit />
                  </IconButton>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={editDialog} onClose={() => setEditDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Edit Zone: {selectedZone?.name}</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12}>
              <Typography>Spawn Rate: {(zoneSettings.spawnRate * 100).toFixed(0)}%</Typography>
              <Slider
                value={zoneSettings.spawnRate}
                min={0.1}
                max={5.0}
                step={0.1}
                onChange={(e, value) => setZoneSettings({ ...zoneSettings, spawnRate: value })}
                marks={[{ value: 1.0, label: '100%' }]}
              />
            </Grid>
            <Grid item xs={12}>
              <Typography>Loot Rate: {(zoneSettings.lootRate * 100).toFixed(0)}%</Typography>
              <Slider
                value={zoneSettings.lootRate}
                min={0.1}
                max={5.0}
                step={0.1}
                onChange={(e, value) => setZoneSettings({ ...zoneSettings, lootRate: value })}
                marks={[{ value: 1.0, label: '100%' }]}
              />
            </Grid>
            <Grid item xs={12}>
              <Typography>Experience Rate: {(zoneSettings.expRate * 100).toFixed(0)}%</Typography>
              <Slider
                value={zoneSettings.expRate}
                min={0.1}
                max={5.0}
                step={0.1}
                onChange={(e, value) => setZoneSettings({ ...zoneSettings, expRate: value })}
                marks={[{ value: 1.0, label: '100%' }]}
              />
            </Grid>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>Day/Night Cycle</InputLabel>
                <Select
                  value={zoneSettings.dayNightCycle}
                  label="Day/Night Cycle"
                  onChange={(e) => setZoneSettings({ ...zoneSettings, dayNightCycle: e.target.value })}
                >
                  <MenuItem value="normal">Normal</MenuItem>
                  <MenuItem value="permanent_day">Permanent Day</MenuItem>
                  <MenuItem value="permanent_night">Permanent Night</MenuItem>
                  <MenuItem value="fast">Fast Cycle</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>Weather</InputLabel>
                <Select
                  value={zoneSettings.weather}
                  label="Weather"
                  onChange={(e) => setZoneSettings({ ...zoneSettings, weather: e.target.value })}
                >
                  <MenuItem value="none">None</MenuItem>
                  <MenuItem value="rain">Rain</MenuItem>
                  <MenuItem value="snow">Snow</MenuItem>
                  <MenuItem value="fog">Fog</MenuItem>
                  <MenuItem value="storm">Storm</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>Active Event</InputLabel>
                <Select
                  value={zoneSettings.eventActive}
                  label="Active Event"
                  onChange={(e) => setZoneSettings({ ...zoneSettings, eventActive: e.target.value })}
                >
                  <MenuItem value="">None</MenuItem>
                  <MenuItem value="invasion">Monster Invasion</MenuItem>
                  <MenuItem value="blight">Blight Event</MenuItem>
                  <MenuItem value="breach">Breach</MenuItem>
                </Select>
              </FormControl>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditDialog(false)}>Cancel</Button>
          <Button onClick={handleSaveZone} variant="contained" startIcon={<Save />}>Save</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default ZoneControl;
