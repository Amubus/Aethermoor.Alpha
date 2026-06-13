namespace FallenEmpire.Shared.Enums;

public enum PlayerClass
{
    BladeDancer = 1,
    Ranger = 2,
    Spellweaver = 3,
    Stormcaller = 4,
    Necromancer = 5,
    Psion = 6,
    Paladin = 7,
    Auramancer = 8,
    Crusader = 9,
    BloodKnight = 10,
    Berserker = 11,
    Shadow = 12,
    Druid = 13,
    Alchemist = 14
}

public enum ItemQuality
{
    Normal = 0,
    Magic = 1,
    Rare = 2,
    Unique = 3,
    Legendary = 4
}

public enum DamageType
{
    Physical = 0,
    Fire = 1,
    Cold = 2,
    Lightning = 3,
    Chaos = 4,
    Holy = 5,
    Mind = 6
}

public enum ItemType
{
    Weapon = 0,
    Armor = 1,
    Accessory = 2,
    Consumable = 3,
    Quest = 4,
    Material = 5,
    Currency = 6
}

public enum EquipmentSlot
{
    Head = 0,
    Body = 1,
    MainHand = 2,
    OffHand = 3,
    Ring1 = 4,
    Ring2 = 5,
    Amulet = 6,
    Belt = 7,
    Gloves = 8,
    Boots = 9,
    Companion = 10,
    SkillGem1 = 11,
    SkillGem2 = 12,
    SkillGem3 = 13
}

public enum ZoneEventType
{
    None = 0,
    EnemyWave = 1,
    BossRush = 2,
    XPEvent = 3,
    RareSurge = 4,
    LootEvent = 5,
    CurrencyEvent = 6,
    Custom = 7
}

public enum AdminRole
{
    None = 0,
    Support = 1,
    Moderator = 2,
    GameMaster = 3,
    SuperAdmin = 4
}

public enum Biome
{
    FallenEmpire = 1,
    FrozenNecropolis = 2,
    SunkenCathedral = 3,
    DeepUndercity = 4,
    BlightedWilds = 5,
    IronFortress = 6,
    InfernalAbyss = 7,
    CelestialRealm = 8,
    VoidNexus = 9,
    SacredLight = 10,
    ShatteredLust = 11,
    BlightedMire = 12,
    EternalShadow = 13
}

public enum ChatChannel
{
    Say = 0,
    Whisper = 1,
    Party = 2,
    Guild = 3,
    Trade = 4,
    Global = 5,
    System = 6
}

public enum ReputationTier
{
    Unknown = 0,
    Neutral = 1,
    Friendly = 2,
    Honored = 3,
    Revered = 4,
    Exalted = 5
}

public enum ShopItemType
{
    CharacterSkin = 0,
    WeaponEffect = 1,
    CompanionSkin = 2,
    HousingItem = 3,
    Emote = 4,
    InventoryPage = 5,
    BankTab = 6,
    Subscription = 7
}

public enum SubscriptionTier
{
    None = 0,
    VIP = 1,
    Premium = 2,
    Legend = 3
}

public enum PacketType
{
    // Client to Server
    Login = 1000,
    Register = 1001,
    Move = 1002,
    Attack = 1003,
    UseSkill = 1004,
    Interact = 1005,
    TradeInvite = 1006,
    TradeAccept = 1007,
    TradeAddItem = 1008,
    TradeConfirm = 1009,
    PartyInvite = 1010,
    PartyAccept = 1011,
    GuildCreate = 1012,
    GuildInvite = 1013,
    Chat = 1014,
    Whisper = 1015,
    EquipItem = 1016,
    UnequipItem = 1017,
    UseItem = 1018,
    DropItem = 1019,
    PickupItem = 1020,
    EnterZone = 1021,
    
    // Server to Client
    LoginSuccess = 2000,
    LoginFailed = 2001,
    PlayerUpdate = 2002,
    PlayerSpawn = 2003,
    PlayerDespawn = 2004,
    EntitySpawn = 2005,
    EntityDespawn = 2006,
    EntityUpdate = 2007,
    Damage = 2008,
    Heal = 2009,
    SkillUsed = 2010,
    SkillCooldown = 2011,
    ItemPickedUp = 2012,
    ItemDropped = 2013,
    InventoryUpdate = 2014,
    EquipmentUpdate = 2015,
    QuestUpdate = 2016,
    QuestComplete = 2017,
    LevelUp = 2018,
    ChatMessage = 2019,
    WhisperReceived = 2020,
    PartyInviteReceived = 2021,
    GuildInviteReceived = 2022,
    TradeRequestReceived = 2023,
    ZoneChange = 2024,
    Error = 2025
}