using System;
using System.Collections.Generic;
using System.Linq;
using Microsoft.Xna.Framework;
using FallenEmpire.Client.Entities;

namespace FallenEmpire.Client.GameData
{
    public class PartyManager
    {
        private static PartyManager? _instance;
        public static PartyManager Instance => _instance ??= new PartyManager();

        private List<PartyMember> _members = new();
        private string? _partyLeaderId;
        private bool _inParty;
        private const int MaxPartySize = 6;

        public IReadOnlyList<PartyMember> Members => _members;
        public bool InParty => _inParty;
        public string? PartyLeaderId => _partyLeaderId;

        public event EventHandler<PartyMember>? MemberJoined;
        public event EventHandler<string>? MemberLeft;
        public event EventHandler<string>? MemberKicked;
        public event EventHandler<PartyMember>? LeaderChanged;
        public event EventHandler? PartyDisbanded;

        private PartyManager() { }

        public bool CreateParty(PlayerData leader)
        {
            if (_inParty) return false;

            _members.Clear();
            _members.Add(new PartyMember
            {
                Id = leader.Id,
                Name = leader.Name,
                Level = leader.Level,
                Class = leader.CharacterClass,
                Position = leader.Position,
                HealthPercent = leader.Health / leader.MaxHealth,
                ManaPercent = leader.Mana / leader.MaxMana,
                IsOnline = true
            });

            _partyLeaderId = leader.Id;
            _inParty = true;
            LeaderChanged?.Invoke(this, _members[0]);
            return true;
        }

        public bool InvitePlayer(PlayerData player)
        {
            if (!_inParty) return false;
            if (_members.Count >= MaxPartySize) return false;
            if (_members.Any(m => m.Id == player.Id)) return false;

            var member = new PartyMember
            {
                Id = player.Id,
                Name = player.Name,
                Level = player.Level,
                Class = player.CharacterClass,
                Position = player.Position,
                HealthPercent = player.Health / player.MaxHealth,
                ManaPercent = player.Mana / player.MaxMana,
                IsOnline = true
            };

            _members.Add(member);
            MemberJoined?.Invoke(this, member);
            return true;
        }

        public bool AcceptInvite(string playerId)
        {
            var member = _members.FirstOrDefault(m => m.Id == playerId);
            if (member != null)
            {
                member.IsOnline = true;
                return true;
            }
            return false;
        }

        public bool LeaveParty(string playerId)
        {
            if (!_inParty) return false;

            var member = _members.FirstOrDefault(m => m.Id == playerId);
            if (member == null) return false;

            _members.Remove(member);
            MemberLeft?.Invoke(this, playerId);

            if (playerId == _partyLeaderId)
            {
                if (_members.Count > 0)
                {
                    _partyLeaderId = _members[0].Id;
                    LeaderChanged?.Invoke(this, _members[0]);
                }
                else
                {
                    DisbandParty();
                    return true;
                }
            }

            if (_members.Count == 0)
                DisbandParty();

            return true;
        }

        public bool KickPlayer(string playerId)
        {
            if (!_inParty) return false;
            if (_partyLeaderId != _members[0].Id) return false;

            var member = _members.FirstOrDefault(m => m.Id == playerId);
            if (member == null) return false;
            if (playerId == _partyLeaderId) return false;

            _members.Remove(member);
            MemberKicked?.Invoke(this, playerId);

            if (_members.Count == 0)
                DisbandParty();

            return true;
        }

        public void DisbandParty()
        {
            _members.Clear();
            _partyLeaderId = null;
            _inParty = false;
            PartyDisbanded?.Invoke(this, EventArgs.Empty);
        }

        public void UpdateMember(string playerId, Vector2 position, float healthPercent, float manaPercent)
        {
            var member = _members.FirstOrDefault(m => m.Id == playerId);
            if (member != null)
            {
                member.Position = position;
                member.HealthPercent = healthPercent;
                member.ManaPercent = manaPercent;
            }
        }

        public void SetMemberOnline(string playerId, bool isOnline)
        {
            var member = _members.FirstOrDefault(m => m.Id == playerId);
            if (member != null)
                member.IsOnline = isOnline;
        }

        public PartyMember? GetMember(string playerId)
        {
            return _members.FirstOrDefault(m => m.Id == playerId);
        }

        public List<string> GetLootRules()
        {
            return new List<string> { "Free for All", "Round Robin", "Master Looter" };
        }
    }

    public class PartyMember
    {
        public string Id { get; set; } = "";
        public string Name { get; set; } = "";
        public int Level { get; set; }
        public string Class { get; set; } = "";
        public Vector2 Position { get; set; }
        public float HealthPercent { get; set; }
        public float ManaPercent { get; set; }
        public bool IsOnline { get; set; }
    }
}