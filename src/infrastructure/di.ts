import type { FastifyInstance } from 'fastify';

import type { IAdminActivityRepository } from '../domain/repositories/IAdminActivityRepository';
import type { IAdminUserRepository } from '../domain/repositories/IAdminUserRepository';
import type { INotificationRepository } from '../domain/repositories/INotificationRepository';
import type { IUserRepository } from '../domain/repositories/IUserRepository';
import type { IAdminAuthService } from '../domain/services/IAdminAuthService';
import type { IAdminBannerService } from '../domain/services/IAdminBannerService';
import type { IAdminCategoryService } from '../domain/services/IAdminCategoryService';
import type { IAdminCouponService } from '../domain/services/IAdminCouponService';
import type { IAdminCustomerService } from '../domain/services/IAdminCustomerService';
import type { IAdminDashboardService } from '../domain/services/IAdminDashboardService';
import type { IAdminOrderService } from '../domain/services/IAdminOrderService';
import type { IAdminProductService } from '../domain/services/IAdminProductService';
import type { IAdminReportService } from '../domain/services/IAdminReportService';
import type { IAdminReturnService } from '../domain/services/IAdminReturnService';
import type { IAdminReviewService } from '../domain/services/IAdminReviewService';
import type { IAdminTeamService } from '../domain/services/IAdminTeamService';
import type { ICartService } from '../domain/services/ICartService';
import type { ICustomerAuthService } from '../domain/services/ICustomerAuthService';
import type { IMediaStorageService } from '../domain/services/IMediaStorageService';
import type { IMailService } from '../domain/services/IMailService';
import type { INotificationService } from '../domain/services/INotificationService';
import type { IOrderService } from '../domain/services/IOrderService';
import type { IReviewService } from '../domain/services/IReviewService';
import type { IStoreService } from '../domain/services/IStoreService';
import type { IStorefrontCategoryService } from '../domain/services/IStorefrontCategoryService';
import type { IStorefrontHomeService } from '../domain/services/IStorefrontHomeService';
import type { IStorefrontProductService } from '../domain/services/IStorefrontProductService';
import type { IWishlistService } from '../domain/services/IWishlistService';
import type { JwtPayload } from '../middleware/auth';
import { AdminAuthService } from '../routes/admin/auth/service';
import { AdminBannerService } from '../routes/admin/banners/service';
import { AdminCategoryService } from '../routes/admin/categories/service';
import { AdminCouponService } from '../routes/admin/coupons/service';
import { AdminCustomerService } from '../routes/admin/customers/service';
import { AdminDashboardService } from '../routes/admin/dashboard/service';
import { AdminOrderService } from '../routes/admin/orders/service';
import { AdminProductService } from '../routes/admin/products/service';
import { AdminReportService } from '../routes/admin/reports/service';
import { AdminReturnService } from '../routes/admin/returns/service';
import { AdminReviewService } from '../routes/admin/reviews/service';
import { AdminTeamService } from '../routes/admin/team/service';
import { CustomerAuthService } from '../routes/storefront/auth/service';
import { CartService } from '../routes/storefront/cart/service';
import { StorefrontCategoryService } from '../routes/storefront/categories/service';
import { StorefrontHomeService } from '../routes/storefront/home/service';
import { NotificationService } from '../routes/storefront/notifications/service';
import { OrderService } from '../routes/storefront/orders/service';
import { StorefrontProductService } from '../routes/storefront/products/service';
import { ReviewService } from '../routes/storefront/reviews/service';
import { StoreService } from '../routes/storefront/store/service';
import { WishlistService } from '../routes/storefront/wishlist/service';
import { CloudinaryMediaStorageService } from '../services/CloudinaryMediaStorageService';
import { CustomerMailer } from '../services/CustomerMailer';
import { LocalMediaStorageService } from '../services/LocalMediaStorageService';
import { storeCurrency } from '../utils/money';
import { AdminActivityRepository } from './repositories/adminActivity';
import { AdminCatalogRepository } from './repositories/adminCatalog';
import { AdminRefreshTokenRepository } from './repositories/adminRefreshToken';
import { AdminSalesRepository } from './repositories/adminSales';
import { AdminUserRepository } from './repositories/adminUser';
import { BannerRepository } from './repositories/banner';
import { CartRepository } from './repositories/cart';
import { CategoryRepository } from './repositories/category';
import { CouponRepository } from './repositories/coupon';
import { NotificationRepository } from './repositories/notification';
import { OrderRepository } from './repositories/order';
import { PasswordResetTokenRepository } from './repositories/passwordResetToken';
import { ProductRepository } from './repositories/product';
import { RefreshTokenRepository } from './repositories/refreshToken';
import { ReturnRepository } from './repositories/return';
import { ReviewRepository } from './repositories/review';
import { StoreSettingsRepository } from './repositories/storeSettings';
import { UserRepository } from './repositories/user';
import { WishlistRepository } from './repositories/wishlist';

const ACCESS_TOKEN_EXPIRY = '1h';

export interface DiContainer {
  userRepo: IUserRepository;
  adminUserRepo: IAdminUserRepository;
  adminActivityRepo: IAdminActivityRepository;
  notificationRepo: INotificationRepository;
  customerAuthService: ICustomerAuthService;
  storefrontHomeService: IStorefrontHomeService;
  storefrontCategoryService: IStorefrontCategoryService;
  storefrontProductService: IStorefrontProductService;
  cartService: ICartService;
  wishlistService: IWishlistService;
  orderService: IOrderService;
  notificationService: INotificationService;
  reviewService: IReviewService;
  storeService: IStoreService;
  adminAuthService: IAdminAuthService;
  adminBannerService: IAdminBannerService;
  adminCategoryService: IAdminCategoryService;
  adminCouponService: IAdminCouponService;
  adminCustomerService: IAdminCustomerService;
  adminDashboardService: IAdminDashboardService;
  adminOrderService: IAdminOrderService;
  adminProductService: IAdminProductService;
  adminReportService: IAdminReportService;
  adminReturnService: IAdminReturnService;
  adminReviewService: IAdminReviewService;
  adminTeamService: IAdminTeamService;
  mediaStorageService: IMediaStorageService;
}

declare module 'fastify' {
  interface FastifyInstance {
    di: DiContainer;
  }
}

function mediaStorage(uploadDir: string): IMediaStorageService {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  if (CLOUDINARY_CLOUD_NAME && CLOUDINARY_API_KEY && CLOUDINARY_API_SECRET) {
    return new CloudinaryMediaStorageService({
      cloudName: CLOUDINARY_CLOUD_NAME,
      apiKey: CLOUDINARY_API_KEY,
      apiSecret: CLOUDINARY_API_SECRET,
    });
  }
  return new LocalMediaStorageService(
    uploadDir,
    (process.env.PUBLIC_BASE_URL || 'http://127.0.0.1:4100').replace(/\/$/, ''),
  );
}

export function registerDi(
  fastify: FastifyInstance,
  options: { uploadDir: string; mailService: IMailService | null },
): void {
  const userRepo = new UserRepository();
  const refreshTokenRepo = new RefreshTokenRepository();
  const categoryRepo = new CategoryRepository();
  const productRepo = new ProductRepository();
  const couponRepo = new CouponRepository();
  const reviewRepo = new ReviewRepository();
  const returnRepo = new ReturnRepository();
  const storeSettingsRepo = new StoreSettingsRepository();
  const bannerRepo = new BannerRepository();
  const cartRepo = new CartRepository();
  const wishlistRepo = new WishlistRepository();
  const orderRepo = new OrderRepository();
  const notificationRepo = new NotificationRepository();
  const adminUserRepo = new AdminUserRepository();
  const adminRefreshTokenRepo = new AdminRefreshTokenRepository();
  const adminCatalogRepo = new AdminCatalogRepository();
  const adminSalesRepo = new AdminSalesRepository();

  const mailer = new CustomerMailer(
    options.mailService,
    (err) => fastify.log.error(err, 'An email could not be sent'),
    {
      name: process.env.STORE_NAME || 'MoanCart',
      siteUrl: (process.env.SITE_URL || 'http://localhost:3000').replace(/\/$/, ''),
      currency: storeCurrency(),
    },
  );

  const timeZone = process.env.STORE_TIMEZONE || 'Asia/Kolkata';

  const signJwt = (payload: JwtPayload) =>
    fastify.jwt.sign(payload, { expiresIn: ACCESS_TOKEN_EXPIRY });

  fastify.decorate('di', {
    userRepo,
    adminUserRepo,
    adminActivityRepo: new AdminActivityRepository(),
    notificationRepo,
    customerAuthService: new CustomerAuthService(
      userRepo,
      refreshTokenRepo,
      new PasswordResetTokenRepository(),
      mailer,
      signJwt,
    ),
    storefrontHomeService: new StorefrontHomeService(bannerRepo, categoryRepo, productRepo),
    storefrontCategoryService: new StorefrontCategoryService(categoryRepo),
    storefrontProductService: new StorefrontProductService(productRepo),
    cartService: new CartService(cartRepo, productRepo, couponRepo),
    wishlistService: new WishlistService(wishlistRepo, productRepo),
    orderService: new OrderService(
      orderRepo,
      cartRepo,
      productRepo,
      notificationRepo,
      userRepo,
      mailer,
      returnRepo,
      storeSettingsRepo,
    ),
    notificationService: new NotificationService(notificationRepo),
    reviewService: new ReviewService(reviewRepo, productRepo),
    storeService: new StoreService(storeSettingsRepo),
    adminAuthService: new AdminAuthService(
      adminUserRepo,
      adminRefreshTokenRepo,
      signJwt,
    ),
    adminBannerService: new AdminBannerService(adminCatalogRepo),
    adminCategoryService: new AdminCategoryService(adminCatalogRepo),
    adminCouponService: new AdminCouponService(couponRepo),
    adminCustomerService: new AdminCustomerService(adminSalesRepo),
    adminDashboardService: new AdminDashboardService(adminSalesRepo, returnRepo, timeZone),
    adminOrderService: new AdminOrderService(
      adminSalesRepo,
      orderRepo,
      productRepo,
      notificationRepo,
      mailer,
    ),
    adminProductService: new AdminProductService(adminCatalogRepo),
    adminReportService: new AdminReportService(adminSalesRepo, timeZone),
    adminReturnService: new AdminReturnService(
      returnRepo,
      productRepo,
      notificationRepo,
      mailer,
    ),
    adminReviewService: new AdminReviewService(reviewRepo),
    adminTeamService: new AdminTeamService(adminUserRepo, adminRefreshTokenRepo),
    mediaStorageService: mediaStorage(options.uploadDir),
  });
}
