import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, Typography, Button, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Box, Chip, IconButton, Dialog, DialogTitle, DialogContent, DialogActions, FormControl, InputLabel, Select, MenuItem, Grid, Slider } from '@mui/material';
import { Add, Edit, Delete, Refresh, PersonAdd, Block } from '@mui/icons-material';

const SpawnManager = () => {
  const [spawns, setSpawns] = useState([]);
  const [zones, setZones] = useState([]);
  const [enemyTypes, setEnemyTypes] = useState([]);
  const [addDialog, setAddDialog] = useState(false);
  const [editDialog, setEditDialog] = useState(false);
  const [selectedSpawn, setSelectedSpawn] = useState(null);
  const [newSpawn, setNewSpawn] = useState({
    zoneId: '',
    enemyTypeId: '',
    minCount: 1,
    maxCount: 5,
    spawnInterval: 60,
    respawnTime: 120,
    patrolRadius: 100,
    aggressive: true
  });

  useEffect(() => {
    fetchSpawns();
    fetchZones();
    fetchEnemyTypes();
  }, []);

  const fetchSpawns = async () => {
    try {
      const response = await fetch('/api/admin/spawns');
      const data = await response.json();
      setSpawns(data);
    } catch (error) {
      console.error('Failed to fetch spawns:', error);
    }
  };

  const fetchZones = async () => {
    try {
      const response = await fetch('/api/admin/zones');
      const data = await response.json();
      setZones(data);
    } catch (error) {
      console.error('Failed to fetch zones:', error);
    }
  };

  const fetchEnemyTypes = async () => {
    try {
      const response = await fetch('/api/admin/enemy-types');
      const data = await response.json();
      setEnemyTypes(data);
    } catch (error) {
      console.error('Failed to fetch enemy types:', error);
    }
  };

  const handleAddSpawn = async () => {
    try {
      await fetch('/api/admin/spawns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newSpawn)
      });
      setAddDialog(false);
      setNewSpawn({
        zoneId: '',
        enemyTypeId: '',
        minCount: 1,
        maxCount: 5,
        spawnInterval: 60,
        respawnTime: 120,
        patrolRadius: 100,
        aggressive: true
      });
      fetchSpawns();
    } catch (error) {
      console.error('Failed to add spawn:', error);
    }
  };

  const handleEditSpawn = (spawn) => {
    setSelectedSpawn(spawn);
    setNewSpawn({
      zoneId: spawn.zoneId,
      enemyTypeId: spawn.enemyTypeId,
      minCount: spawn.minCount,
      maxCount: spawn.maxCount,
      spawnInterval: spawn.spawnInterval,
      respawnTime: spawn.respawnTime,
      patrolRadius: spawn.patrolRadius,
      aggressive: spawn.aggressive
    });
    setEditDialog(true);
  };

  const handleSaveEdit = async () => {
    try {
      await fetch(`/api/admin/spawns/${selectedSpawn.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newSpawn)
      });
      setEditDialog(false);
      fetchSpawns();
    } catch (error) {
      console.error('Failed to save spawn:', error);
    }
  };

  const handleDeleteSpawn = async (spawnId) => {
    if (!window.confirm('Are you sure you want to delete this spawn?')) return;
    try {
      await fetch(`/api/admin/spawns/${spawnId}`, { method: 'DELETE' });
      fetchSpawns();
    } catch (error) {
      console.error('Failed to delete spawn:', error);
    }
  };

  const handleSpawnNow = async (spawnId) => {
    try {
      await fetch(`/api/admin/spawns/${spawnId}/spawn-now`, { method: 'POST' });
    } catch (error) {
      console.error('Failed to trigger spawn:', error);
    }
  };

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
        <Typography variant="h4">Spawn Manager</Typography>
        <Button variant="contained" startIcon={<Add />} onClick={() => setAddDialog(true)}>
          Add Spawn
        </Button>
      </Box>

      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>ID</TableCell>
              <TableCell>Zone</TableCell>
              <TableCell>Enemy Type</TableCell>
              <TableCell>Count</TableCell>
              <TableCell>Interval</TableCell>
              <TableCell>Respawn</TableCell>
              <TableCell>Behavior</TableCell>
              <TableCell>Active</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {spawns.map((spawn) => (
              <TableRow key={spawn.id}>
                <TableCell>{spawn.id}</TableCell>
                <TableCell>{spawn.zoneName}</TableCell>
                <TableCell>{spawn.enemyTypeName}</TableCell>
                <TableCell>{spawn.minCount} - {spawn.maxCount}</TableCell>
                <TableCell>{spawn.spawnInterval}s</TableCell>
                <TableCell>{spawn.respawnTime}s</TableCell>
                <TableCell>
                  <Chip 
                    label={spawn.aggressive ? 'Aggressive' : 'Passive'} 
                    color={spawn.aggressive ? 'error' : 'default'}
                    size="small"
                  />
                </TableCell>
                <TableCell>
                  <Chip 
                    label={spawn.active ? 'Active' : 'Inactive'} 
                    color={spawn.active ? 'success' : 'default'}
                    size="small"
                  />
                </TableCell>
                <TableCell>
                  <IconButton onClick={() => handleSpawnNow(spawn.id)} title="Spawn Now">
                    <PersonAdd />
                  </IconButton>
                  <IconButton onClick={() => handleEditSpawn(spawn)}>
                    <Edit />
                  </IconButton>
                  <IconButton onClick={() => handleDeleteSpawn(spawn.id)}>
                    <Delete />
                  </IconButton>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={addDialog} onClose={() => setAddDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add New Spawn</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>Zone</InputLabel>
                <Select
                  value={newSpawn.zoneId}
                  label="Zone"
                  onChange={(e) => setNewSpawn({ ...newSpawn, zoneId: e.target.value })}
                >
                  {zones.map((zone) => (
                    <MenuItem key={zone.id} value={zone.id}>{zone.name}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>Enemy Type</InputLabel>
                <Select
                  value={newSpawn.enemyTypeId}
                  label="Enemy Type"
                  onChange={(e) => setNewSpawn({ ...newSpawn, enemyTypeId: e.target.value })}
                >
                  {enemyTypes.map((type) => (
                    <MenuItem key={type.id} value={type.id}>{type.name}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={6}>
              <TextField
                fullWidth
                label="Min Count"
                type="number"
                value={newSpawn.minCount}
                onChange={(e) => setNewSpawn({ ...newSpawn, minCount: parseInt(e.target.value) })}
              />
            </Grid>
            <Grid item xs={6}>
              <TextField
                fullWidth
                label="Max Count"
                type="number"
                value={newSpawn.maxCount}
                onChange={(e) => setNewSpawn({ ...newSpawn, maxCount: parseInt(e.target.value) })}
              />
            </Grid>
            <Grid item xs={6}>
              <TextField
                fullWidth
                label="Spawn Interval (seconds)"
                type="number"
                value={newSpawn.spawnInterval}
                onChange={(e) => setNewSpawn({ ...newSpawn, spawnInterval: parseInt(e.target.value) })}
              />
            </Grid>
            <Grid item xs={6}>
              <TextField
                fullWidth
                label="Respawn Time (seconds)"
                type="number"
                value={newSpawn.respawnTime}
                onChange={(e) => setNewSpawn({ ...newSpawn, respawnTime: parseInt(e.target.value) })}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Patrol Radius"
                type="number"
                value={newSpawn.patrolRadius}
                onChange={(e) => setNewSpawn({ ...newSpawn, patrolRadius: parseInt(e.target.value) })}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAddDialog(false)}>Cancel</Button>
          <Button onClick={handleAddSpawn} variant="contained">Add Spawn</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={editDialog} onClose={() => setEditDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Edit Spawn</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={6}>
              <TextField
                fullWidth
                label="Min Count"
                type="number"
                value={newSpawn.minCount}
                onChange={(e) => setNewSpawn({ ...newSpawn, minCount: parseInt(e.target.value) })}
              />
            </Grid>
            <Grid item xs={6}>
              <TextField
                fullWidth
                label="Max Count"
                type="number"
                value={newSpawn.maxCount}
                onChange={(e) => setNewSpawn({ ...newSpawn, maxCount: parseInt(e.target.value) })}
              />
            </Grid>
            <Grid item xs={6}>
              <TextField
                fullWidth
                label="Spawn Interval (seconds)"
                type="number"
                value={newSpawn.spawnInterval}
                onChange={(e) => setNewSpawn({ ...newSpawn, spawnInterval: parseInt(e.target.value) })}
              />
            </Grid>
            <Grid item xs={6}>
              <TextField
                fullWidth
                label="Respawn Time (seconds)"
                type="number"
                value={newSpawn.respawnTime}
                onChange={(e) => setNewSpawn({ ...newSpawn, respawnTime: parseInt(e.target.value) })}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditDialog(false)}>Cancel</Button>
          <Button onClick={handleSaveEdit} variant="contained">Save</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default SpawnManager;
