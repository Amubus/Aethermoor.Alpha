import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, Typography, Button, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Box, Chip, IconButton, Dialog, DialogTitle, DialogContent, DialogActions, Grid, Tabs, Tab, Avatar } from '@mui/material';
import { Search, Edit, Delete, Block, Mail, Inventory, Person, TrendingUp, Warning, CheckCircle } from '@mui/icons-material';

const PlayerManager = () => {
  const [players, setPlayers] = useState([]);
  const [selectedPlayer, setSelectedPlayer] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewDialog, setViewDialog] = useState(false);
  const [editDialog, setEditDialog] = useState(false);
  const [activeTab, setActiveTab] = useState(0);
  const [playerStats, setPlayerStats] = useState(null);
  const [playerInventory, setPlayerInventory] = useState(null);
  const [playerSkills, setPlayerSkills] = useState(null);

  useEffect(() => {
    fetchPlayers();
  }, [searchQuery]);

  const fetchPlayers = async () => {
    try {
      const response = await fetch(`/api/admin/players?q=${searchQuery}`);
      const data = await response.json();
      setPlayers(data);
    } catch (error) {
      console.error('Failed to fetch players:', error);
    }
  };

  const handleViewPlayer = async (player) => {
    setSelectedPlayer(player);
    setViewDialog(true);
    setActiveTab(0);
    
    try {
      const [statsRes, inventoryRes, skillsRes] = await Promise.all([
        fetch(`/api/admin/players/${player.id}/stats`),
        fetch(`/api/admin/players/${player.id}/inventory`),
        fetch(`/api/admin/players/${player.id}/skills`)
      ]);
      
      setPlayerStats(await statsRes.json());
      setPlayerInventory(await inventoryRes.json());
      setPlayerSkills(await skillsRes.json());
    } catch (error) {
      console.error('Failed to load player data:', error);
    }
  };

  const handleBanPlayer = async (playerId) => {
    if (!window.confirm('Are you sure you want to ban this player?')) return;
    try {
      await fetch(`/api/admin/players/${playerId}/ban`, { method: 'POST' });
      fetchPlayers();
    } catch (error) {
      console.error('Failed to ban player:', error);
    }
  };

  const handleUnbanPlayer = async (playerId) => {
    try {
      await fetch(`/api/admin/players/${playerId}/unban`, { method: 'POST' });
      fetchPlayers();
    } catch (error) {
      console.error('Failed to unban player:', error);
    }
  };

  const handleSendMail = async (playerId) => {
    const message = window.prompt('Enter mail message:');
    if (!message) return;
    try {
      await fetch(`/api/admin/players/${playerId}/mail`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message })
      });
    } catch (error) {
      console.error('Failed to send mail:', error);
    }
  };

  const handleTeleportPlayer = async (playerId) => {
    const zoneId = window.prompt('Enter zone ID to teleport to:');
    if (!zoneId) return;
    try {
      await fetch(`/api/admin/players/${playerId}/teleport`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ zoneId })
      });
      fetchPlayers();
    } catch (error) {
      console.error('Failed to teleport player:', error);
    }
  };

  const handleResetSkills = async (playerId) => {
    if (!window.confirm('Are you sure you want to reset this player\'s skills?')) return;
    try {
      await fetch(`/api/admin/players/${playerId}/reset-skills`, { method: 'POST' });
    } catch (error) {
      console.error('Failed to reset skills:', error);
    }
  };

  const handleModifyCurrency = async (playerId, currencyType, amount) => {
    try {
      await fetch(`/api/admin/players/${playerId}/currency`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currencyType, amount })
      });
      if (selectedPlayer && selectedPlayer.id === playerId) {
        handleViewPlayer(selectedPlayer);
      }
    } catch (error) {
      console.error('Failed to modify currency:', error);
    }
  };

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" gutterBottom>Player Manager</Typography>
      
      <Box sx={{ display: 'flex', gap: 2, mb: 3 }}>
        <TextField
          fullWidth
          placeholder="Search players by name..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          InputProps={{
            startAdornment: <Search />
          }}
        />
      </Box>

      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Player</TableCell>
              <TableCell>Level</TableCell>
              <TableCell>Class</TableCell>
              <TableCell>Zone</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Play Time</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {players.map((player) => (
              <TableRow key={player.id}>
                <TableCell>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Avatar>{player.name[0]}</Avatar>
                    <Typography>{player.name}</Typography>
                  </Box>
                </TableCell>
                <TableCell>{player.level}</TableCell>
                <TableCell>{player.class}</TableCell>
                <TableCell>{player.zone}</TableCell>
                <TableCell>
                  <Chip 
                    icon={player.online ? <CheckCircle /> : <Warning />}
                    label={player.online ? 'Online' : 'Offline'}
                    color={player.online ? 'success' : 'default'}
                    size="small"
                  />
                  {player.banned && <Chip label="Banned" color="error" size="small" sx={{ ml: 1 }} />}
                </TableCell>
                <TableCell>{Math.floor(player.playTime / 3600)}h</TableCell>
                <TableCell>
                  <IconButton onClick={() => handleViewPlayer(player)} title="View">
                    <Person />
                  </IconButton>
                  <IconButton onClick={() => handleTeleportPlayer(player.id)} title="Teleport">
                    <TrendingUp />
                  </IconButton>
                  <IconButton onClick={() => handleSendMail(player.id)} title="Send Mail">
                    <Mail />
                  </IconButton>
                  {player.banned ? (
                    <IconButton onClick={() => handleUnbanPlayer(player.id)} title="Unban">
                      <CheckCircle />
                    </IconButton>
                  ) : (
                    <IconButton onClick={() => handleBanPlayer(player.id)} title="Ban">
                      <Block />
                    </IconButton>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={viewDialog} onClose={() => setViewDialog(false)} maxWidth="md" fullWidth>
        <DialogTitle>Player: {selectedPlayer?.name}</DialogTitle>
        <DialogContent>
          <Tabs value={activeTab} onChange={(e, v) => setActiveTab(v)}>
            <Tab label="Overview" />
            <Tab label="Inventory" />
            <Tab label="Skills" />
          </Tabs>
          
          <Box sx={{ mt: 2 }}>
            {activeTab === 0 && playerStats && (
              <Grid container spacing={2}>
                <Grid item xs={6}>
                  <Typography variant="h6">Character</Typography>
                  <Typography>Class: {playerStats.class}</Typography>
                  <Typography>Level: {playerStats.level}</Typography>
                  <Typography>Experience: {playerStats.experience} / {playerStats.nextLevelExp}</Typography>
                  <Typography>Zone: {playerStats.zone}</Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="h6">Stats</Typography>
                  <Typography>Health: {playerStats.health} / {playerStats.maxHealth}</Typography>
                  <Typography>Mana: {playerStats.mana} / {playerStats.maxMana}</Typography>
                  <Typography>Strength: {playerStats.strength}</Typography>
                  <Typography>Dexterity: {playerStats.dexterity}</Typography>
                  <Typography>Intelligence: {playerStats.intelligence}</Typography>
                </Grid>
                <Grid item xs={12}>
                  <Typography variant="h6">Currency</Typography>
                  <Box sx={{ display: 'flex', gap: 2 }}>
                    <Chip label={`Gold: ${playerStats.gold}`} />
                    <Chip label={`Platinum: ${playerStats.platinum}`} />
                    <Chip label={`Guild Coins: ${playerStats.guildCoins}`} />
                  </Box>
                </Grid>
                <Grid item xs={12}>
                  <Button 
                    variant="outlined" 
                    color="warning"
                    onClick={() => handleResetSkills(selectedPlayer.id)}
                  >
                    Reset Skills
                  </Button>
                </Grid>
              </Grid>
            )}
            
            {activeTab === 1 && playerInventory && (
              <Box>
                <Typography variant="h6">Inventory ({playerInventory.itemCount}/36)</Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 2 }}>
                  {playerInventory.items?.map((item, index) => (
                    <Chip 
                      key={index}
                      label={`${item.name} (${item.quantity})`}
                      onClick={() => {/* Show item details */}}
                    />
                  ))}
                </Box>
              </Box>
            )}
            
            {activeTab === 2 && playerSkills && (
              <Box>
                <Typography variant="h6">Active Skills</Typography>
                {playerSkills.activeSkills?.map((skill, index) => (
                  <Typography key={index}>{skill.name} - Level {skill.level}</Typography>
                ))}
                <Typography variant="h6" sx={{ mt: 2 }}>Passive Skills</Typography>
                {playerSkills.passiveSkills?.map((skill, index) => (
                  <Typography key={index}>{skill.name} - Level {skill.level}</Typography>
                ))}
              </Box>
            )}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setViewDialog(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default PlayerManager;
