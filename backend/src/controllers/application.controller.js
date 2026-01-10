import cloudinary from "../lib/cloudinary.js";
import { prisma } from "../lib/prisma.js";

const uploadBufferToCloudinary = (
  buffer,
  folder = "applications",
  resource_type = "raw",
  access_mode = "public"
) => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type, access_mode },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );
    stream.end(buffer);
  });
};

export const createJobApplication = async (req, res, next) => {
  try {
    const { lastName, firstName, email, telephone, position, message } =
      req.body;
    let cvUrl = "";

    if (req.file && req.file.buffer) {
      try {
        const result = await uploadBufferToCloudinary(
          req.file.buffer,
          "applications",
          "auto"
        );
        cvUrl = result.secure_url;
      } catch (err) {
        console.error("Cloudinary upload failed:", err);
        return res.status(500).json({
          error:
            "Erreur lors de l'upload du CV. Vérifiez la configuration Cloudinary.",
        });
      }
    } else {
      return res.status(400).json({ error: "Le CV est requis" });
    }

    const application = await prisma.jobApplication.create({
      data: {
        lastName,
        firstName,
        email,
        telephone,
        position: position || "Chef Cuisinier",
        message,
        cvUrl,
      },
    });

    res.status(201).json(application);
  } catch (error) {
    next(error);
  }
};

export const getJobApplications = async (req, res, next) => {
  try {
    const applications = await prisma.jobApplication.findMany({
      orderBy: { createdAt: "desc" },
    });
    res.json(applications);
  } catch (error) {
    next(error);
  }
};
