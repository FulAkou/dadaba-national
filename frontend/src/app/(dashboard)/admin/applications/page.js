"use client";

import DataTable from "@/components/admin/DataTable";
import Button from "@/components/ui/Button";
import applicationService from "@/services/application.service";
import { Download, Search } from "lucide-react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";

export default function AdminApplicationsPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [applications, setApplications] = useState([]);

  useEffect(() => {
    fetchApplications();
  }, []);

  const fetchApplications = async () => {
    setIsLoading(true);
    try {
      const data = await applicationService.getAllApplications();
      setApplications(data);
    } catch (error) {
      toast.error("Erreur lors du chargement des candidatures");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownloadCV = async (app) => {
    if (!app.cvUrl) {
      toast.error("Aucun CV disponible pour ce candidat");
      return;
    }

    console.log("Downloading CV, URL:", app.cvUrl);

    // Détecte si l'URL est du même origin que l'app (donc nécessite peut-être cookies)
    let isSameOrigin = false;
    try {
      const u = new URL(app.cvUrl, window.location.href);
      isSameOrigin = u.origin === window.location.origin;
    } catch (e) {
      /* ignore invalid URL */
    }

    try {
      // Récupère le fichier en mode CORS et suit les redirections
      const res = await fetch(app.cvUrl, {
        mode: "cors",
        redirect: "follow",
        credentials: isSameOrigin ? "include" : "omit",
      });

      console.log("CV fetch response:", res.status, res.statusText);
      console.log("Response Content-Type:", res.headers.get("content-type"));
      console.log(
        "Response AC-Allow-Origin:",
        res.headers.get("access-control-allow-origin")
      );

      if (!res.ok) {
        // Lecture du corps pour aider au debug (si présent)
        let text = null;
        try {
          text = await res.text();
        } catch (e) {
          /* ignore */
        }
        console.error("CV fetch failed", {
          status: res.status,
          statusText: res.statusText,
          body: text,
          url: app.cvUrl,
        });
        toast.error(
          `Erreur lors de la récupération (${res.status} ${res.statusText})`
        );
        // Tentative de fallback en ouvrant l'URL directement
        try {
          window.open(app.cvUrl, "_blank");
        } catch (e) {
          toast.error("Impossible d'ouvrir le fichier en fallback");
        }
        return;
      }

      const blob = await res.blob();

      // Détermine le nom de fichier depuis l'URL ou fallback
      const urlParts = app.cvUrl.split("/");
      const rawName = urlParts[urlParts.length - 1].split("?")[0];
      const extension = (rawName.match(/\.[a-z0-9]+$/i) || [".pdf"])[0];
      const filename = `${app.firstName}_${app.lastName}_CV${extension}`;

      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);

      toast.success("Téléchargement démarré");
    } catch (err) {
      console.error("Download CV failed (exception)", err);
      // Cas fréquent: erreur CORS -> message type "Failed to fetch"
      if (err && err.message && err.message.includes("Failed to fetch")) {
        toast.error(
          "Échec: vérifiez le CORS ou si l'URL est accessible depuis le navigateur (voir onglet Réseau)"
        );
      } else {
        toast.error(err.message || "Impossible de récupérer le fichier");
      }

      // Fallback: ouvrir l'URL dans un nouvel onglet (peut contourner CORS)
      try {
        window.open(app.cvUrl, "_blank");
      } catch (e) {
        toast.error("Impossible d'ouvrir le CV en fallback");
      }
    }
  };

  const filteredApplications = applications.filter(
    (app) =>
      app.lastName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      app.firstName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      app.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const columns = [
    {
      header: "Candidat",
      cell: (row) => (
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-full bg-primary-100 flex items-center justify-center text-primary-600 font-bold border border-primary-200">
            {row.lastName.charAt(0).toUpperCase()}
            {row.firstName.charAt(0).toUpperCase()}
          </div>
          <div className="flex flex-col">
            <span className="font-bold text-secondary-900">
              {row.firstName} {row.lastName}
            </span>
            <span className="text-xs text-secondary-400">{row.email}</span>
          </div>
        </div>
      ),
    },
    {
      header: "Poste",
      cell: (row) => (
        <span className="px-3 py-1 rounded-full bg-blue-100 text-blue-600 text-[10px] font-black uppercase tracking-widest">
          {row.position}
        </span>
      ),
    },
    {
      header: "Date",
      cell: (row) => (
        <span className="text-sm text-secondary-600">
          {new Date(row.createdAt).toLocaleDateString()}
        </span>
      ),
    },
    {
      header: "CV",
      cell: (row) => (
        <Button
          size="sm"
          variant="outline"
          className="gap-2 h-8 px-3"
          onClick={() => handleDownloadCV(row)}
        >
          <Download className="w-4 h-4" />
          Télécharger
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h1 className="text-4xl font-black font-outfit text-secondary-900 leading-tight">
            Gestion <span className="text-primary-500">Candidatures</span>
          </h1>
          <p className="text-secondary-500 font-medium">
            Suivi des recrutements pour le poste de Chef Cuisinier
          </p>
        </div>
      </div>

      <div className="flex items-center gap-4 bg-white p-4 rounded-3xl border border-secondary-100 shadow-sm">
        <div className="relative flex-grow">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary-400 w-5 h-5" />
          <input
            type="text"
            placeholder="Rechercher par nom, prénom ou email..."
            className="w-full pl-10 pr-4 py-3 rounded-2xl border border-secondary-100 focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 outline-none transition-all"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filteredApplications}
        isLoading={isLoading}
        emptyMessage="Aucune candidature reçue pour le moment."
      />
    </div>
  );
}
