import { Router } from 'express';
import { getFeatureSettings, updateFeatureSetting } from '../controllers/settings.controller';
import { authenticateToken } from '../middlewares/auth';
import { requirePermission } from '../middlewares/rbac';

const router = Router();

router.use(authenticateToken);

router.get('/features', requirePermission('FEATURE_SETTINGS', 'view'), getFeatureSettings);
router.put('/features/:key', requirePermission('FEATURE_SETTINGS', 'edit'), updateFeatureSetting);

export default router;
