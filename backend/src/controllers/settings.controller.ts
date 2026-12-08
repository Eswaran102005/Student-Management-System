import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';

export async function getFeatureSettings(req: Request, res: Response, next: NextFunction) {
  try {
    const settings = await prisma.featureSetting.findMany({
      orderBy: { key: 'asc' },
    });

    return res.json({
      success: true,
      data: settings,
    });
  } catch (err) {
    next(err);
  }
}

const updateFeatureSettingSchema = z.object({
  isEnabled: z.boolean().optional(),
  configJson: z.string().optional(),
});

export async function updateFeatureSetting(req: Request, res: Response, next: NextFunction) {
  try {
    const { key } = req.params;
    const data = updateFeatureSettingSchema.parse(req.body);

    const setting = await prisma.featureSetting.upsert({
      where: { key },
      update: {
        ...(data.isEnabled !== undefined ? { isEnabled: data.isEnabled } : {}),
        ...(data.configJson !== undefined ? { configJson: data.configJson } : {}),
      },
      create: {
        key,
        name: key.replace(/_/g, ' '),
        isEnabled: data.isEnabled ?? true,
        configJson: data.configJson,
      },
    });

    return res.json({
      success: true,
      data: setting,
      message: `Feature setting ${key} updated successfully`,
    });
  } catch (err) {
    next(err);
  }
}
