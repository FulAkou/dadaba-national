import cloudinary from "../lib/cloudinary.js";
import { prisma } from "../lib/prisma.js";

const uploadBufferToCloudinary = (buffer, folder = "dishes") => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );
    stream.end(buffer);
  });
};

export const getDishes = async (req, res, next) => {
  try {
    const {
      search,
      minPrice,
      maxPrice,
      userId,
      page = 1,
      limit = 10,
    } = req.query;
    const skip = (page - 1) * limit;

    const where = {};
    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
      ];
    }
    if (minPrice !== undefined || maxPrice !== undefined) {
      where.price = {};
      if (minPrice !== undefined) where.price.gte = parseFloat(minPrice);
      if (maxPrice !== undefined) where.price.lte = parseFloat(maxPrice);
    }
    if (userId) where.userId = userId;

    const [dishes, total] = await Promise.all([
      prisma.dish.findMany({
        where,
        skip: parseInt(skip),
        take: parseInt(limit),
        include: {
          user: {
            select: {
              id: true,
              name: true,
            },
          },
          _count: {
            select: {
              reviews: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.dish.count({ where }),
    ]);

    res.json({
      dishes,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getDish = async (req, res, next) => {
  try {
    const { id } = req.params;

    const dish = await prisma.dish.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            name: true,
          },
        },
        reviews: {
          where: {
            status: "APPROVED",
          },
          include: {
            user: {
              select: {
                id: true,
                name: true,
              },
            },
            replies: {
              include: {
                user: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
              },
            },
          },
          orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
          take: 20,
        },
        _count: {
          select: {
            reviews: true,
          },
        },
      },
    });

    if (!dish) {
      return res.status(404).json({ error: "Plat non trouvé" });
    }

    res.json(dish);
  } catch (error) {
    next(error);
  }
};

export const createDish = async (req, res, next) => {
  try {
    const { name, description, imageUrl, price } = req.body;
    const userId = req.user.id;

    const DEFAULT_IMAGE =
      process.env.DEFAULT_DISH_IMAGE ||
      "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?q=80&w=1000&auto=format&fit=crop";

    // Use provided imageUrl if any, otherwise default
    let finalImageUrl = imageUrl || DEFAULT_IMAGE;

    // Try to upload file buffer to Cloudinary when available and configured
    if (req.file && req.file.buffer) {
      if (
        process.env.CLOUDINARY_CLOUD_NAME &&
        process.env.CLOUDINARY_API_KEY &&
        process.env.CLOUDINARY_API_SECRET
      ) {
        try {
          const result = await uploadBufferToCloudinary(
            req.file.buffer,
            "dishes"
          );
          finalImageUrl = result.secure_url;
        } catch (err) {
          console.error("Cloudinary upload failed:", err);
          // Fallback to provided imageUrl or default image
        }
      } else {
        console.warn(
          "Cloudinary not configured, storing image as base64 in DB for dev use"
        );
        try {
          if (req.file && req.file.buffer) {
            finalImageUrl = `data:${
              req.file.mimetype
            };base64,${req.file.buffer.toString("base64")}`;
          }
        } catch (err) {
          console.error("Failed to convert image to base64:", err);
        }
      }
    }

    const dish = await prisma.dish.create({
      data: {
        name,
        description,
        imageUrl: finalImageUrl,
        price: parseFloat(price),
        userId,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    res.status(201).json(dish);
  } catch (error) {
    next(error);
  }
};

export const updateDish = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, description, imageUrl, price } = req.body;

    // Check if dish exists
    const existingDish = await prisma.dish.findUnique({
      where: { id },
    });

    if (!existingDish) {
      return res.status(404).json({ error: "Plat non trouvé" });
    }

    const DEFAULT_IMAGE =
      process.env.DEFAULT_DISH_IMAGE ||
      "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?q=80&w=1000&auto=format&fit=crop";

    // Start from provided imageUrl or existing image or default
    let finalImageUrl = imageUrl || existingDish.imageUrl || DEFAULT_IMAGE;

    if (req.file && req.file.buffer) {
      if (
        process.env.CLOUDINARY_CLOUD_NAME &&
        process.env.CLOUDINARY_API_KEY &&
        process.env.CLOUDINARY_API_SECRET
      ) {
        try {
          const result = await uploadBufferToCloudinary(
            req.file.buffer,
            "dishes"
          );
          finalImageUrl = result.secure_url;
        } catch (err) {
          console.error("Cloudinary upload failed:", err);
          // Keep existing image
        }
      } else {
        console.warn(
          "Cloudinary not configured, storing uploaded image as base64 in DB for dev use"
        );
        try {
          if (req.file && req.file.buffer) {
            finalImageUrl = `data:${
              req.file.mimetype
            };base64,${req.file.buffer.toString("base64")}`;
          }
        } catch (err) {
          console.error("Failed to convert image to base64:", err);
        }
      }
    }

    const dish = await prisma.dish.update({
      where: { id },
      data: {
        ...(name && { name }),
        ...(description && { description }),
        ...(finalImageUrl && { imageUrl: finalImageUrl }),
        ...(price !== undefined && { price: parseFloat(price) }),
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    res.json(dish);
  } catch (error) {
    next(error);
  }
};

export const deleteDish = async (req, res, next) => {
  try {
    const { id } = req.params;

    await prisma.dish.delete({
      where: { id },
    });

    res.json({ message: "Plat supprimé avec succès" });
  } catch (error) {
    next(error);
  }
};
