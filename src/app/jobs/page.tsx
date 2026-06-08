"use client";

import { useState } from "react";
import Link from "next/link";
import { JOB_LISTINGS, COMPANY_COLORS } from "@/data/jobs";
import type { JobPost } from "@/data/jobs";

const companies = ["全部", ...Array.from(new Set(JOB_LISTINGS.map((j) => j.company)))];
const types = ["全部", "全职", "实习", "校招"];

export default function JobsPage() {
  const [selectedCompany, setSelectedCompany] = useState("全部");
  const [selectedType, setSelectedType] = useState("全部");
  const [searchQuery, setSearchQuery] = useState("");

  const filteredJobs = JOB_LISTINGS.filter((job) => {
    const matchCompany =
      selectedCompany === "全部" || job.company === selectedCompany;
    const matchType = selectedType === "全部" || job.type === selectedType;
    const matchSearch =
      searchQuery === "" ||
      job.position.toLowerCase().includes(searchQuery.toLowerCase()) ||
      job.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase())) ||
      job.company.toLowerCase().includes(searchQuery.toLowerCase());
    return matchCompany && matchType && matchSearch;
  });

  return (
    <div className="min-h-screen" style={{ background: "#FAFAF8" }}>
      {/* Header */}
      <header className="sticky top-0 z-50 border-b" style={{ borderColor: "#E5E5E0", background: "rgba(255,255,255,0.92)", backdropFilter: "blur(12px)" }}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/" className="text-sm font-semibold" style={{ color: "#D97706" }}>
              ResumeAI
            </Link>
            <span className="text-gray-300">|</span>
            <h1 className="text-sm font-medium text-gray-700">大厂招聘</h1>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/interview" className="text-xs text-gray-500 hover:text-gray-700 transition-colors">
              AI 面试
            </Link>
            <Link href="/history" className="text-xs text-gray-500 hover:text-gray-700 transition-colors">
              历史记录
            </Link>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
        {/* Hero */}
        <div className="text-center mb-8">
          <h2 className="text-2xl font-semibold mb-2" style={{ color: "#1A1A1A" }}>
            大厂热招职位
          </h2>
          <p className="text-sm" style={{ color: "#6B7280" }}>
            发现心仪岗位，一键评估适配度与投递成功率
          </p>
        </div>

        {/* Filters */}
        <div className="rounded-xl border p-4 mb-6" style={{ background: "#FFFFFF", borderColor: "#E5E5E0" }}>
          {/* Search */}
          <div className="mb-4">
            <input
              type="text"
              placeholder="搜索职位、技能或公司..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-4 py-2.5 rounded-lg border text-sm outline-none transition-all focus:ring-2"
              style={{ borderColor: "#E5E5E0" }}
              onFocus={(e) => { e.target.style.borderColor = "#D97706"; e.target.style.boxShadow = "0 0 0 3px rgba(217,119,6,0.1)"; }}
              onBlur={(e) => { e.target.style.borderColor = "#E5E5E0"; e.target.style.boxShadow = "none"; }}
            />
          </div>
          {/* Company Filter */}
          <div className="mb-3">
            <span className="text-xs font-medium text-gray-500 mr-2">公司</span>
            <div className="inline-flex flex-wrap gap-1.5">
              {companies.map((c) => (
                <button
                  key={c}
                  onClick={() => setSelectedCompany(c)}
                  className="px-3 py-1 rounded-full text-xs font-medium transition-all"
                  style={{
                    background: selectedCompany === c ? "#D97706" : "#F5F5F0",
                    color: selectedCompany === c ? "#FFFFFF" : "#6B7280",
                  }}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
          {/* Type Filter */}
          <div>
            <span className="text-xs font-medium text-gray-500 mr-2">类型</span>
            <div className="inline-flex flex-wrap gap-1.5">
              {types.map((t) => (
                <button
                  key={t}
                  onClick={() => setSelectedType(t)}
                  className="px-3 py-1 rounded-full text-xs font-medium transition-all"
                  style={{
                    background: selectedType === t ? "#D97706" : "#F5F5F0",
                    color: selectedType === t ? "#FFFFFF" : "#6B7280",
                  }}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Results Count */}
        <p className="text-xs text-gray-400 mb-4">
          共 {filteredJobs.length} 个职位
        </p>

        {/* Job Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredJobs.map((job) => (
            <JobCard key={job.id} job={job} />
          ))}
        </div>

        {filteredJobs.length === 0 && (
          <div className="text-center py-16">
            <p className="text-gray-400 text-sm">暂无匹配的职位</p>
          </div>
        )}
      </div>
    </div>
  );
}

function JobCard({ job }: { job: JobPost }) {
  const colors = COMPANY_COLORS[job.company] || { bg: "bg-gray-50", text: "text-gray-700", border: "border-gray-200" };

  return (
    <Link href={`/jobs/${job.id}`}>
      <div
        className="rounded-xl border p-5 transition-all hover:shadow-md hover:-translate-y-0.5 cursor-pointer h-full flex flex-col"
        style={{ background: "#FFFFFF", borderColor: "#E5E5E0" }}
      >
        {/* Company & Position */}
        <div className="flex items-start gap-3 mb-3">
          <div
            className={`w-10 h-10 rounded-lg flex items-center justify-center text-lg font-bold flex-shrink-0 ${colors.bg} ${colors.text}`}
          >
            {job.companyLogo}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold truncate" style={{ color: "#1A1A1A" }}>
              {job.position}
            </h3>
            <p className="text-xs mt-0.5" style={{ color: "#6B7280" }}>
              {job.company} · {job.department}
            </p>
          </div>
        </div>

        {/* Tags */}
        <div className="flex flex-wrap gap-1 mb-3">
          {job.tags.slice(0, 4).map((tag) => (
            <span
              key={tag}
              className="px-2 py-0.5 rounded text-xs"
              style={{ background: "#FEF3C7", color: "#92400E" }}
            >
              {tag}
            </span>
          ))}
        </div>

        {/* Meta Info */}
        <div className="flex items-center gap-3 text-xs mb-3" style={{ color: "#6B7280" }}>
          <span>{job.location}</span>
          <span>·</span>
          <span>{job.experience}</span>
          <span>·</span>
          <span>{job.education}</span>
        </div>

        {/* Spacer */}
        <div className="flex-1" />

        {/* Salary & CTA */}
        <div className="flex items-center justify-between pt-3 border-t" style={{ borderColor: "#F5F5F0" }}>
          <span className="text-sm font-semibold" style={{ color: "#D97706" }}>
            {job.salary}
          </span>
          <span className="text-xs px-2.5 py-1 rounded-full font-medium" style={{ background: "#FEF3C7", color: "#92400E" }}>
            适配评估 →
          </span>
        </div>
      </div>
    </Link>
  );
}
