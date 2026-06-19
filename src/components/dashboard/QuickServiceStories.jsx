import React from 'react';
import { motion } from 'framer-motion';
import { ExternalLink, Heart, Bookmark } from 'lucide-react';

const serviceCards = [
  {
    label: 'Daily Memo',
    title: 'Service Tasks',
    date: '09',
    note: 'Doc',
    url: 'https://www.tamm.abudhabi',
    image: 'https://media.base44.com/images/public/69f1aff23e60ded819a464ea/cefdaa35d_image.png',
  },
  {
    label: 'Analysis',
    title: 'Data Insights',
    date: 'AI',
    note: 'Live',
    url: 'https://icp.gov.ae',
    image: 'https://media.base44.com/images/public/69f1aff23e60ded819a464ea/e95ef43f6_image.png',
  },
  {
    label: 'Workflow',
    title: 'Smart Services',
    date: '24',
    note: 'Hub',
    url: 'https://www.mohre.gov.ae',
    image: 'https://media.base44.com/images/public/69f1aff23e60ded819a464ea/4dd68d2c4_image.png',
  },
];

export default function QuickServiceStories() {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-black text-white">Quick Services</h2>
          <p className="text-xs text-white/40">Visual shortcut cards for daily work</p>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {serviceCards.map((card, index) => (
          <motion.a
            key={card.title}
            href={card.url}
            target="_blank"
            rel="noopener noreferrer"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.06 }}
            whileHover={{ y: -5, scale: 1.015 }}
            className="group relative min-h-[260px] overflow-hidden rounded-[2rem] border border-white/10 bg-black shadow-[0_24px_70px_rgba(0,0,0,0.45)]"
          >
            <img src={card.image} alt={card.title} className="absolute inset-0 h-full w-full object-cover opacity-70 transition duration-500 group-hover:scale-105 group-hover:opacity-85" />
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/45 to-transparent" />
            <div className="absolute left-4 top-4 rounded-full border border-white/10 bg-white/90 px-3 py-2 text-xs font-bold text-black shadow-lg">{card.label}</div>
            <div className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white text-red-500 shadow-lg"><Heart className="h-5 w-5 fill-red-500" /></div>
            <div className="absolute inset-x-4 bottom-4 rounded-[1.5rem] bg-[#211f1c]/92 p-4 backdrop-blur-xl">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-xl font-black text-white">{card.title}</h3>
                  <p className="mt-1 text-sm text-white/55">Smart daily service access</p>
                </div>
                <ExternalLink className="h-5 w-5 text-white/50" />
              </div>
              <div className="mt-8 flex items-end justify-between">
                <p className="text-5xl font-black text-white">{card.date} <span className="text-base font-bold text-white/45">{card.note}</span></p>
                <Bookmark className="h-7 w-7 text-white/80" />
              </div>
            </div>
          </motion.a>
        ))}
      </div>
    </section>
  );
}