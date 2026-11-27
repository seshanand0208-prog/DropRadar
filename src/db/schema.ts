// src/db/schema.ts
import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  avatarUrl: text('avatar_url'),
  passwordHash: text('password_hash'),
  authProvider: text('auth_provider').default('email').notNull(),
  role: text('role').default('user').notNull(),
  themePreference: text('theme_preference').default('light').notNull(),
  totalSavedInr: integer('total_saved_inr').default(0).notNull(),
  rewardPoints: integer('reward_points').default(0).notNull(),
  referralCode: text('referral_code').unique(),
  emailAlertsEnabled: boolean('email_alerts_enabled').default(true).notNull(),
  pushAlertsEnabled: boolean('push_alerts_enabled').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const stores = pgTable('stores', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  domain: text('domain').notNull().unique(),
  directUrl: text('direct_url').default('').notNull(),
  commerceType: text('commerce_type').default('ecommerce').notNull(),
  deliveryLabel: text('delivery_label').default('2-4 days delivery').notNull(),
  accentColor: text('accent_color').notNull(),
  affiliateTag: text('affiliate_tag'),
  adapterType: text('adapter_type').default('seeded').notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  avgDeliveryDays: integer('avg_delivery_days').default(3).notNull(),
});

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  brand: text('brand').notNull(),
  modelNumber: text('model_number').notNull(),
  category: text('category').notNull(),
  description: text('description').notNull(),
  imageUrl: text('image_url').notNull(),
  galleryUrls: jsonb('gallery_urls').$type<string[]>().default([]).notNull(),
  specs: jsonb('specs').$type<Record<string, string>>().default({}).notNull(),
  mrpInr: integer('mrp_inr').notNull(),
  lowestEverInr: integer('lowest_ever_inr').notNull(),
  highestEverInr: integer('highest_ever_inr').notNull(),
  avg90dInr: integer('avg_90d_inr').notNull(),
  currentBestInr: integer('current_best_inr').notNull(),
  rating: real('rating').default(4.5).notNull(),
  reviewCount: integer('review_count').default(120).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const storeListings = pgTable(
  'store_listings',
  {
    id: serial('id').primaryKey(),
    productId: integer('product_id')
      .references(() => products.id, { onDelete: 'cascade' })
      .notNull(),
    storeId: integer('store_id')
      .references(() => stores.id, { onDelete: 'cascade' })
      .notNull(),
    externalSku: text('external_sku').notNull(),
    productUrl: text('product_url').notNull(),
    affiliateUrl: text('affiliate_url').notNull(),
    currentPriceInr: integer('current_price_inr').notNull(),
    claimedMrpInr: integer('claimed_mrp_inr').notNull(),
    inStock: boolean('in_stock').default(true).notNull(),
    sellerName: text('seller_name').notNull(),
    sellerRating: real('seller_rating').default(4.4).notNull(),
    deliveryText: text('delivery_text').notNull(),
    bankOfferText: text('bank_offer_text'),
    lastCheckedAt: timestamp('last_checked_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('store_listing_store_sku_idx').on(table.storeId, table.externalSku)],
);

export const priceSnapshots = pgTable('price_snapshots', {
  id: serial('id').primaryKey(),
  listingId: integer('listing_id')
    .references(() => storeListings.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  storeId: integer('store_id')
    .references(() => stores.id, { onDelete: 'cascade' })
    .notNull(),
  priceInr: integer('price_inr').notNull(),
  claimedMrpInr: integer('claimed_mrp_inr').notNull(),
  saleEvent: text('sale_event'),
  recordedAt: timestamp('recorded_at').notNull(),
});

export const deals = pgTable('deals', {
  id: serial('id').primaryKey(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  listingId: integer('listing_id')
    .references(() => storeListings.id, { onDelete: 'cascade' })
    .notNull(),
  dropPercent: integer('drop_percent').notNull(),
  isLowestEver: boolean('is_lowest_ever').default(false).notNull(),
  isFakeDiscount: boolean('is_fake_discount').default(false).notNull(),
  trustScore: integer('trust_score').default(92).notNull(),
  featuredRank: integer('featured_rank'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const alerts = pgTable('alerts', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  targetPriceInr: integer('target_price_inr'),
  alertType: text('alert_type').default('target_price').notNull(),
  notifyEmail: boolean('notify_email').default(true).notNull(),
  notifyPush: boolean('notify_push').default(false).notNull(),
  isPaused: boolean('is_paused').default(false).notNull(),
  triggeredAt: timestamp('triggered_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const collections = pgTable('collections', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  shareSlug: text('share_slug').notNull().unique(),
  isPublic: boolean('is_public').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const wishlistItems = pgTable('wishlist_items', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  collectionId: integer('collection_id').references(() => collections.id, { onDelete: 'set null' }),
  savedPriceInr: integer('saved_price_inr').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const coupons = pgTable('coupons', {
  id: serial('id').primaryKey(),
  storeId: integer('store_id')
    .references(() => stores.id, { onDelete: 'cascade' })
    .notNull(),
  code: text('code').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  bankName: text('bank_name'),
  minOrderInr: integer('min_order_inr').default(0).notNull(),
  workedCount: integer('worked_count').default(0).notNull(),
  failedCount: integer('failed_count').default(0).notNull(),
  expiresAt: timestamp('expires_at'),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const couponVotes = pgTable('coupon_votes', {
  id: serial('id').primaryKey(),
  couponId: integer('coupon_id')
    .references(() => coupons.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  worked: boolean('worked').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const linkedDevices = pgTable(
  'linked_devices',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    deviceId: text('device_id').notNull(),
    deviceName: text('device_name').notNull(),
    platform: text('platform').default('web').notNull(),
    notificationsEnabled: boolean('notifications_enabled').default(true).notNull(),
    lastSeenAt: timestamp('last_seen_at').defaultNow().notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('linked_device_user_device_idx').on(table.userId, table.deviceId)],
);

export const notificationLogs = pgTable('notification_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  alertId: integer('alert_id').references(() => alerts.id, { onDelete: 'set null' }),
  productId: integer('product_id').references(() => products.id, { onDelete: 'set null' }),
  productSlug: text('product_slug'),
  title: text('title').default('Price Drop Alert').notNull(),
  newPriceInr: integer('new_price_inr'),
  oldPriceInr: integer('old_price_inr'),
  isRead: boolean('is_read').default(false).notNull(),
  channel: text('channel').notNull(),
  status: text('status').notNull(),
  message: text('message').notNull(),
  sentAt: timestamp('sent_at').defaultNow().notNull(),
});

export const referrals = pgTable('referrals', {
  id: serial('id').primaryKey(),
  referrerUserId: integer('referrer_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  referredUserId: integer('referred_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  pointsAwarded: integer('points_awarded').default(100).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Drizzle Relations
export const usersRelations = relations(users, ({ many }) => ({
  alerts: many(alerts),
  collections: many(collections),
  wishlistItems: many(wishlistItems),
  couponVotes: many(couponVotes),
  linkedDevices: many(linkedDevices),
  notificationLogs: many(notificationLogs),
}));

export const storesRelations = relations(stores, ({ many }) => ({
  listings: many(storeListings),
  coupons: many(coupons),
}));

export const productsRelations = relations(products, ({ many }) => ({
  listings: many(storeListings),
  snapshots: many(priceSnapshots),
  deals: many(deals),
  alerts: many(alerts),
  wishlistItems: many(wishlistItems),
}));

export const storeListingsRelations = relations(storeListings, ({ one, many }) => ({
  product: one(products, {
    fields: [storeListings.productId],
    references: [products.id],
  }),
  store: one(stores, {
    fields: [storeListings.storeId],
    references: [stores.id],
  }),
  snapshots: many(priceSnapshots),
}));

export const priceSnapshotsRelations = relations(priceSnapshots, ({ one }) => ({
  listing: one(storeListings, {
    fields: [priceSnapshots.listingId],
    references: [storeListings.id],
  }),
  product: one(products, {
    fields: [priceSnapshots.productId],
    references: [products.id],
  }),
  store: one(stores, {
    fields: [priceSnapshots.storeId],
    references: [stores.id],
  }),
}));

export const dealsRelations = relations(deals, ({ one }) => ({
  product: one(products, {
    fields: [deals.productId],
    references: [products.id],
  }),
  listing: one(storeListings, {
    fields: [deals.listingId],
    references: [storeListings.id],
  }),
}));

export const alertsRelations = relations(alerts, ({ one }) => ({
  user: one(users, {
    fields: [alerts.userId],
    references: [users.id],
  }),
  product: one(products, {
    fields: [alerts.productId],
    references: [products.id],
  }),
}));
