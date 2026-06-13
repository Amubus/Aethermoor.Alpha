import React, { useState, useEffect } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Card, CardContent, CardHeader, Typography, Button, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Select, MenuItem, FormControl, InputLabel, Switch, Box, Chip, IconButton, Dialog, DialogTitle, DialogContent, DialogActions } from '@mui/material';
import { Refresh, Add, Edit, Delete, Send, Block, CheckCircle, Error as ErrorIcon } from '@mui/icons-material';

const Dashboard = () => {
  const [stats, setStats] = useState({
    onlinePlayers: 0,
    cpuUsage: 0,
    memoryUsage: 0,
    tickRate: 0
  });
  const [servers, setServers] = useState([]);
  const [metricsData, setMetricsData] = useState([]);

  useEffect(() => {
    fetchDashboardData();
    const interval = setInterval(fetchDashboardData, 5000);
    return () => clearInterval(interval);
  }, []);

  const fetchDashboardData = async () => {
    try {
      const response = await fetch('/api/admin/dashboard');
      const data = await response.json();
      setStats(data.stats);
      setServers(data.servers);
      setMetricsData(prev => [...prev.slice(-30), data.metrics]);
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
    }
  };

  const handleServerAction = async (serverId, action) => {
    try {
      await fetch(`/api/admin/server/${serverId}/${action}`, { method: 'POST' });
      fetchDashboardData();
    } catch (error) {
      console.error('Server action failed:', error);
    }
  };

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" gutterBottom>Admin Dashboard</Typography>
      
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 2, mb: 3 }}>
        <Card>
          <CardContent>
            <Typography color="textSecondary" gutterBottom>Online Players</Typography>
            <Typography variant="h3">{stats.onlinePlayers}</Typography>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <Typography color="textSecondary" gutterBottom>CPU Usage</Typography>
            <Typography variant="h3">{stats.cpuUsage.toFixed(1)}%</Typography>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <Typography color="textSecondary" gutterBottom>Memory Usage</Typography>
            <Typography variant="h3">{(stats.memoryUsage / 1024 / 1024).toFixed(0)} MB</Typography>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <Typography color="textSecondary" gutterBottom>Tick Rate</Typography>
            <Typography variant="h3">{stats.tickRate} tps</Typography>
          </CardContent>
        </Card>
      </Box>

      <Card sx={{ mb: 3 }}>
        <CardHeader title="Server Performance" />
        <CardContent>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={metricsData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="time" />
              <YAxis />
              <Tooltip />
              <Line type="monotone" dataKey="players" stroke="#8884d8" />
              <Line type="monotone" dataKey="tps" stroke="#82ca9d" />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader 
          title="Game Servers" 
          action={
            <Button startIcon={<Add />} variant="contained" color="primary">
              Add Server
            </Button>
          }
        />
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>ID</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Players</TableCell>
                <TableCell>CPU</TableCell>
                <TableCell>Memory</TableCell>
                <TableCell>Biome</TableCell>
                <TableCell>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {servers.map((server) => (
                <TableRow key={server.id}>
                  <TableCell>{server.id}</TableCell>
                  <TableCell>
                    <Chip 
                      icon={server.status === 'Running' ? <CheckCircle /> : <ErrorIcon />}
                      label={server.status}
                      color={server.status === 'Running' ? 'success' : 'error'}
                    />
                  </TableCell>
                  <TableCell>{server.players}</TableCell>
                  <TableCell>{server.cpu.toFixed(1)}%</TableCell>
                  <TableCell>{(server.memory / 1024 / 1024).toFixed(0)} MB</TableCell>
                  <TableCell>{server.biome}</TableCell>
                  <TableCell>
                    <IconButton onClick={() => handleServerAction(server.id, 'restart')}>
                      <Refresh />
                    </IconButton>
                    <IconButton onClick={() => handleServerAction(server.id, 'stop')}>
                      <Block />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>
    </Box>
  );
};

export default Dashboard;