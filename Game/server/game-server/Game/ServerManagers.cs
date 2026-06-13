using System;
using System.Collections.Generic;
using System.Linq;

namespace FallenEmpire.Game
{
    public class ServerPartyManager
    {
        private static ServerPartyManager? _instance;
        public static ServerPartyManager Instance => _instance ??= new ServerPartyManager();

        private Dictionary<int, Party> _parties = new();
        private int _nextPartyId = 1;

        public event Action<int, int>? PartyCreated;
        public event Action<int, int>? PartyDisbanded;
        public event Action<int, int>? MemberJoined;
        public event Action<int, int>? MemberLeft;

        private ServerPartyManager() { }

        public int CreateParty(int leaderId, string leaderName)
        {
            var partyId = Interlocked.Increment(ref _nextPartyId);
            var party = new Party
            {
                Id = partyId,
                LeaderId = leaderId,
                Members = new List<PartyMember>
                {
                    new PartyMember { PlayerId = leaderId, Name = leaderName }
                }
            };
            _parties[partyId] = party;
            PartyCreated?.Invoke(partyId, leaderId);
            return partyId;
        }

        public bool InvitePlayer(int partyId, int playerId, string playerName)
        {
            if (!_parties.TryGetValue(partyId, out var party)) return false;
            if (party.Members.Count >= 6) return false;
            if (party.Members.Any(m => m.PlayerId == playerId)) return false;

            party.PendingInvites.Add(playerId);
            return true;
        }

        public bool AcceptInvite(int partyId, int playerId, string playerName)
        {
            if (!_parties.TryGetValue(partyId, out var party)) return false;
            if (!party.PendingInvites.Contains(playerId)) return false;
            if (party.Members.Count >= 6) return false;

            party.PendingInvites.Remove(playerId);
            party.Members.Add(new PartyMember { PlayerId = playerId, Name = playerName });
            MemberJoined?.Invoke(partyId, playerId);
            return true;
        }

        public bool LeaveParty(int partyId, int playerId)
        {
            if (!_parties.TryGetValue(partyId, out var party)) return false;

            var member = party.Members.FirstOrDefault(m => m.PlayerId == playerId);
            if (member == null) return false;

            party.Members.Remove(member);
            MemberLeft?.Invoke(partyId, playerId);

            if (playerId == party.LeaderId || party.Members.Count == 0)
            {
                DisbandParty(partyId);
            }
            else if (party.Members.Count > 0)
            {
                party.LeaderId = party.Members[0].PlayerId;
            }

            return true;
        }

        public bool KickPlayer(int partyId, int leaderId, int targetId)
        {
            if (!_parties.TryGetValue(partyId, out var party)) return false;
            if (party.LeaderId != leaderId) return false;

            var member = party.Members.FirstOrDefault(m => m.PlayerId == targetId);
            if (member == null) return false;

            party.Members.Remove(member);
            MemberLeft?.Invoke(partyId, targetId);
            return true;
        }

        public void DisbandParty(int partyId)
        {
            if (_parties.Remove(partyId))
            {
                PartyDisbanded?.Invoke(partyId, 0);
            }
        }

        public Party? GetParty(int partyId)
        {
            return _parties.TryGetValue(partyId, out var party) ? party : null;
        }

        public int? GetPlayerParty(int playerId)
        {
            return _parties.FirstOrDefault(p => p.Value.Members.Any(m => m.PlayerId == playerId)).Key;
        }

        public List<int> GetPartyMembers(int partyId)
        {
            if (_parties.TryGetValue(partyId, out var party))
                return party.Members.Select(m => m.PlayerId).ToList();
            return new List<int>();
        }
    }

    public class Party
    {
        public int Id { get; set; }
        public int LeaderId { get; set; }
        public List<PartyMember> Members { get; set; } = new();
        public List<int> PendingInvites { get; set; } = new();
        public int LootRule { get; set; }
    }

    public class PartyMember
    {
        public int PlayerId { get; set; }
        public string Name { get; set; } = "";
        public int Level { get; set; }
        public string Class { get; set; } = "";
    }

    public class ServerGuildManager
    {
        private static ServerGuildManager? _instance;
        public static ServerGuildManager Instance => _instance ??= new ServerGuildManager();

        private Dictionary<int, Guild> _guilds = new();
        private int _nextGuildId = 1;

        private ServerGuildManager() { }

        public int CreateGuild(string name, int founderId)
        {
            var guildId = Interlocked.Increment(ref _nextGuildId);
            var guild = new Guild
            {
                Id = guildId,
                Name = name,
                LeaderId = founderId,
                Members = new List<GuildMember>
                {
                    new GuildMember { PlayerId = founderId, Rank = GuildRank.Leader }
                }
            };
            _guilds[guildId] = guild;
            return guildId;
        }

        public bool InvitePlayer(int guildId, int inviterId, int targetId)
        {
            if (!_guilds.TryGetValue(guildId, out var guild)) return false;
            if (guild.Members.Count >= 100) return false;
            if (guild.Members.Any(m => m.PlayerId == targetId)) return false;

            guild.PendingInvites.Add(targetId);
            return true;
        }

        public bool AcceptInvite(int guildId, int playerId, string playerName)
        {
            if (!_guilds.TryGetValue(guildId, out var guild)) return false;
            if (!guild.PendingInvites.Contains(playerId)) return false;

            guild.PendingInvites.Remove(playerId);
            guild.Members.Add(new GuildMember { PlayerId = playerId, Name = playerName, Rank = GuildRank.Member });
            return true;
        }

        public bool LeaveGuild(int guildId, int playerId)
        {
            if (!_guilds.TryGetValue(guildId, out var guild)) return false;

            var member = guild.Members.FirstOrDefault(m => m.PlayerId == playerId);
            if (member == null) return false;

            if (member.Rank == GuildRank.Leader && guild.Members.Count > 1)
                return false;

            guild.Members.Remove(member);
            if (guild.Members.Count == 0)
                _guilds.Remove(guildId);

            return true;
        }

        public Guild? GetGuild(int guildId)
        {
            return _guilds.TryGetValue(guildId, out var guild) ? guild : null;
        }

        public int? GetPlayerGuild(int playerId)
        {
            return _guilds.FirstOrDefault(g => g.Value.Members.Any(m => m.PlayerId == playerId)).Key;
        }
    }

    public class Guild
    {
        public int Id { get; set; }
        public string Name { get; set; } = "";
        public int LeaderId { get; set; }
        public List<GuildMember> Members { get; set; } = new();
        public List<int> PendingInvites { get; set; } = new();
        public string MOTD { get; set; } = "";
        public int Level { get; set; } = 1;
        public int Experience { get; set; }
        public int Gold { get; set; }
    }

    public class GuildMember
    {
        public int PlayerId { get; set; }
        public string Name { get; set; } = "";
        public GuildRank Rank { get; set; }
        public int RankOrder { get; set; }
    }

    public enum GuildRank
    {
        Member = 0,
        Officer = 1,
        Leader = 2
    }

    public class ServerTradeManager
    {
        private static ServerTradeManager? _instance;
        public static ServerTradeManager Instance => _instance ??= new ServerTradeManager();

        private Dictionary<(int, int), Trade> _activeTrades = new();

        private ServerTradeManager() { }

        public bool StartTrade(int player1Id, int player2Id)
        {
            var key = OrderTradeKey(player1Id, player2Id);
            if (_activeTrades.ContainsKey(key)) return false;

            var trade = new Trade
            {
                Player1Id = player1Id,
                Player2Id = player2Id,
                Player1Items = new List<string>(),
                Player2Items = new List<string>(),
                Player1Gold = 0,
                Player2Gold = 0,
                Player1Accepted = false,
                Player2Accepted = false
            };
            _activeTrades[key] = trade;
            return true;
        }

        public Trade? GetTrade(int player1Id, int player2Id)
        {
            var key = OrderTradeKey(player1Id, player2Id);
            return _activeTrades.TryGetValue(key, out var trade) ? trade : null;
        }

        public bool AddItem(int playerId, int otherPlayerId, string itemId)
        {
            var trade = GetTrade(playerId, otherPlayerId);
            if (trade == null) return false;

            if (trade.Player1Id == playerId)
                trade.Player1Items.Add(itemId);
            else
                trade.Player2Items.Add(itemId);

            trade.Player1Accepted = false;
            trade.Player2Accepted = false;
            return true;
        }

        public bool SetGold(int playerId, int otherPlayerId, int gold)
        {
            var trade = GetTrade(playerId, otherPlayerId);
            if (trade == null) return false;

            if (trade.Player1Id == playerId)
                trade.Player1Gold = gold;
            else
                trade.Player2Gold = gold;

            trade.Player1Accepted = false;
            trade.Player2Accepted = false;
            return true;
        }

        public bool Accept(int playerId, int otherPlayerId)
        {
            var trade = GetTrade(playerId, otherPlayerId);
            if (trade == null) return false;

            if (trade.Player1Id == playerId)
                trade.Player1Accepted = true;
            else
                trade.Player2Accepted = true;

            if (trade.Player1Accepted && trade.Player2Accepted)
            {
                CompleteTrade(trade);
                return true;
            }
            return false;
        }

        public void Cancel(int playerId, int otherPlayerId)
        {
            var key = OrderTradeKey(playerId, otherPlayerId);
            _activeTrades.Remove(key);
        }

        private void CompleteTrade(Trade trade)
        {
            Cancel(trade.Player1Id, trade.Player2Id);
        }

        private (int, int) OrderTradeKey(int a, int b)
        {
            return a < b ? (a, b) : (b, a);
        }
    }

    public class Trade
    {
        public int Player1Id { get; set; }
        public int Player2Id { get; set; }
        public List<string> Player1Items { get; set; } = new();
        public List<string> Player2Items { get; set; } = new();
        public int Player1Gold { get; set; }
        public int Player2Gold { get; set; }
        public bool Player1Accepted { get; set; }
        public bool Player2Accepted { get; set; }
    }
}