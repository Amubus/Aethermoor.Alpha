# Aethermoor - Crash Recovery Documentation

## Overview

Aethermoor implements a comprehensive crash recovery system to prevent data loss, protect player items, and ensure server stability during unexpected shutdowns.

---

## Transaction Log System

### How It Works

Every game action is logged as a transaction **before** it is executed. This creates an append-only log that can be replayed after a crash.

```
┌─────────────┐    ┌──────────────┐    ┌──────────────┐
│  Game Action │───►│ Write to Log │───►│ Execute      │
│  Requested   │    │ (pending)    │    │ Action       │
└─────────────┘    └──────────────┘    └──────────────┘
                                              │
                                        ┌─────┴─────┐
                                        │ Mark as   │
                                        │ completed │
                                        └───────────┘
```

### Transaction Log Format

```json
{
  "transaction_id": "550e8400-e29b-41d4-a716-446655440000",
  "timestamp": "2024-01-15T14:30:00.000Z",
  "server_instance": "game-server-1",
  "player_id": "character-uuid",
  "action": "item_trade",
  "data": {
    "from_inventory_id": "item-instance-uuid",
    "to_inventory_id": "item-instance-uuid",
    "from_character": "player-1-uuid",
    "to_character": "player-2-uuid",
    "gold_amount": 100
  },
  "status": "pending",
  "rollback_data": {
    "from_inventory_snapshot": {...},
    "to_inventory_snapshot": {...},
    "from_gold": 500,
    "to_gold": 200
  }
}
```

### Transaction Types

| Action | Description | Rollback Strategy |
|--------|-------------|------------------|
| `item_trade` | Player-to-player trade | Restore previous inventory state |
| `item_drop` | Monster drops item | Remove item from inventory |
| `item_pickup` | Player picks up item | Return item to ground |
| `item_use` | Consumable used | Restore consumable quantity |
| `item_craft` | Item crafted | Remove crafted item, restore materials |
| `gold_trade` | Gold transferred | Reverse gold transfer |
| `gold_loot` | Gold from monster | Remove gold from player |
| `quest_complete` | Quest completed | Reset quest to active state |
| `level_up` | Character leveled | Revert level and stats |
| `death` | Character died | Restore to pre-death state |

---

## Recovery Procedures

### Automatic Recovery on Server Start

1. **Server starts** and checks for pending transactions
2. **Reads transaction log** from the last known good state
3. **For each pending transaction:**
   - Verify the transaction is still valid (items exist, players online)
   - If valid: replay the transaction and mark as completed
   - If invalid: mark as failed and trigger compensation
4. **Notifies affected players** of any changes
5. **Marks recovery as complete** and begins normal operation

```javascript
// Pseudocode for recovery process
async function recoverFromCrash() {
  const pendingTransactions = await getPendingTransactions();

  for (const tx of pendingTransactions) {
    try {
      const isValid = await validateTransaction(tx);
      if (isValid) {
        await replayTransaction(tx);
        await markTransactionCompleted(tx.id);
      } else {
        await markTransactionFailed(tx.id);
        await compensatePlayer(tx);
      }
    } catch (error) {
      await markTransactionFailed(tx.id);
      await logRecoveryError(tx, error);
    }
  }

  await notifyPlayersOfRecovery();
  console.log('Recovery complete. Processed', pendingTransactions.length, 'transactions.');
}
```

### Manual Recovery

If automatic recovery fails or produces incorrect results:

1. **Review the transaction log** in the admin panel
2. **Identify failed or problematic transactions**
3. **Manually replay or compensate** each transaction
4. **Verify player state** is correct after recovery
5. **Document the recovery** in the admin notes

---

## Item Loss Prevention

### Atomic Operations

All item operations are atomic - they either fully succeed or fully fail:

```javascript
// Atomic trade example
async function executeTrade(trade) {
  const tx = await createTransaction('item_trade', trade);

  try {
    // Begin database transaction
    await db.transaction(async (trx) => {
      // Remove items from player A
      await trx.inventory.update({ id: trade.from_item }, { character_id: null });
      // Remove gold from player A
      await trx.characters.decrement({ id: trade.from_player }, 'gold', trade.gold);
      // Add items to player B
      await trx.inventory.update({ id: trade.from_item }, { character_id: trade.to_player });
      // Add gold to player B
      await trx.characters.increment({ id: trade.to_player }, 'gold', trade.gold);
    });

    // Only mark as completed after DB transaction succeeds
    await markTransactionCompleted(tx.id);
  } catch (error) {
    // DB transaction rolled back automatically
    await markTransactionFailed(tx.id);
    throw error;
  }
}
```

### Soft Deletes

Items are never hard-deleted from the database:
- Deleted items are marked with `is_deleted: true`
- Soft-deleted items are excluded from normal queries
- Admin can restore soft-deleted items
- Items are permanently deleted only after 90 days

### Item Instance Tracking

Every item has a unique instance ID that is tracked throughout its lifecycle:
```
Created → Dropped → Picked up → Traded → Equipped → Used → (Soft Deleted)
```

This allows full audit trail for every item in the game.

---

## Server Restart Process

### Graceful Restart

1. **Admin initiates restart** via admin panel
2. **Server stops accepting new connections**
3. **Server waits for pending transactions** to complete (max 30 seconds)
4. **Server flushes transaction log** to disk
5. **Server saves all player states** to database
6. **Server shuts down**
7. **Server restarts** and runs recovery process
8. **Server begins accepting connections**

### Emergency Restart

If the server crashes unexpectedly:

1. **Process terminates** without cleanup
2. **Transaction log** may have incomplete entries
3. **On restart**, recovery process handles incomplete transactions:
   - Transactions with no completion marker are treated as pending
   - Transactions with completion marker are skipped
   - Incomplete transactions are validated before replay
4. **Players are notified** of any recovery actions

### Restart Notification

```
[SYSTEM] Server is restarting in 60 seconds. Please finish your current actions.
[SYSTEM] Server is restarting in 30 seconds.
[SYSTEM] Server is restarting in 10 seconds.
[SYSTEM] Server is restarting now. You will be reconnected automatically.
[SYSTEM] Server is back online. Welcome back!
```

---

## Affected Player Notification

When recovery actions affect a player's state:

### In-Game Notification
```
[SYSTEM] A server crash occurred while you were playing.
[SYSTEM] We've recovered your lost items and progress.
[SYSTEM] If anything seems incorrect, please contact support.
```

### Item Recovery Notification
```
[SYSTEM] The following items were recovered after server crash:
- Iron Sword (restored to inventory)
- 50 Gold (restored to balance)
[SYSTEM] If you see duplicate items, please do not use them.
[SYSTEM] Contact support if you have any concerns.
```

### Email Notification (for significant losses)
```
Subject: Aethermoor - Server Recovery Notice

Dear [Player],

A server crash occurred on [date] at [time]. During our recovery process,
we were unable to restore the following:

- [Item Name] x[Quantity]

We have credited your account with [compensation] as compensation.

If you believe other items are missing, please reply to this email or
contact our support team.

We apologize for the inconvenience.

- The Aethermoor Team
```

---

## Transaction Log Management

### Log Storage
- Transaction logs are stored in `server/game/logs/transactions.log`
- Logs are rotated daily
- Old logs are compressed and archived
- Logs are backed up daily

### Log Rotation
```bash
# Daily log rotation
0 0 * * * mv server/game/logs/transactions.log server/game/logs/transactions_$(date +\%Y\%m\%d).log
0 0 * * * gzip server/game/logs/transactions_$(date +\%Y\%m\%d).log
```

### Log Cleanup
```bash
# Delete logs older than 90 days
0 1 * * * find server/game/logs/ -name "transactions_*.log.gz" -mtime +90 -delete
```

### Log Integrity
- Each log entry includes a checksum
- Checksums are verified during recovery
- Corrupted entries are flagged and skipped
- Admin is notified of any integrity issues

---

## Disaster Recovery

### Full Server Failure

If the entire server is lost:

1. **Restore database** from the most recent backup
2. **Restore transaction logs** from backup
3. **Run recovery process** on restored data
4. **Verify data integrity** using checksums
5. **Notify all players** of the incident and recovery status
6. **Compensate players** for any unrecoverable losses

### Backup Schedule
| Backup Type | Frequency | Retention |
|-------------|-----------|-----------|
| Database full | Daily | 30 days |
| Database incremental | Hourly | 7 days |
| Transaction logs | Continuous | 90 days |
| World data | Weekly | 30 days |
| Configuration | On change | 90 days |
