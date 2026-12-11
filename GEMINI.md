# Roadmap Generator - Project Guidelines

## Overview
A lightweight, standalone Google Apps Script web application for generating, managing, and visualizing team roadmaps categorized into Now, Next, and Later horizons.

## Core Features
- Standardized Google Sheet Import (`ID`, `Workstream`, `Milestone`, `Date`, `UAT`, `Live`, `Completed`).
- Manual Milestone Creation and in-browser interactive editing.
- Automated Synchronization to centralized Workplan Google Sheet tabs.
- Clean Now / Next / Later matrix view.
- Zero Jira dependencies, zero product/platform silos.

## Technology Stack
- Google Apps Script (V8 runtime)
- React 18 (standalone in HtmlService)
- Tailwind CSS
- Node.js native test runner (`node --test`)
